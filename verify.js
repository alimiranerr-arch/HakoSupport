import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, applyActionCode } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const button = document.getElementById("verifyButton");
const status = document.getElementById("verifyStatus");
const params = new URLSearchParams(window.location.search);
const mode = params.get("mode");
const actionCode = params.get("oobCode");

function show(message, type = "") {
  status.textContent = message;
  status.className = "verify-status" + (type ? " " + type : "");
}

if (mode !== "verifyEmail" || !actionCode) {
  button.disabled = true;
  show("Doğrulama bağlantısı eksik veya hatalı. HakoSupport'a dönüp yeni bir doğrulama e-postası iste.", "error");
}

button.addEventListener("click", async () => {
  if (!actionCode || mode !== "verifyEmail" || button.disabled) return;
  button.disabled = true;
  button.textContent = "Doğrulanıyor...";
  show("E-posta adresin doğrulanıyor...");
  try {
    await applyActionCode(auth, actionCode);
    show("E-posta adresin başarıyla doğrulandı! Artık HakoSupport'a dönüp giriş yapabilirsin.", "success");
    button.textContent = "E-posta doğrulandı";
  } catch (error) {
    console.error("Email verification failed:", error);
    show("Doğrulama başarısız: " + (error.code || "Bilinmeyen hata") + ". Bağlantı süresi dolmuş veya daha önce kullanılmış olabilir. HakoSupport'tan yeni bağlantı iste.", "error");
    button.disabled = false;
    button.textContent = "Tekrar dene";
  }
});