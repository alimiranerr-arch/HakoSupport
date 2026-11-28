import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  applyActionCode,
  checkActionCode,
  verifyPasswordResetCode,
  confirmPasswordReset
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const $ = id => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const mode = params.get("mode");
const actionCode = params.get("oobCode");

const title = $("actionTitle");
const description = $("actionDescription");
const status = $("verifyStatus");
const actionArea = $("verifyAction");
const actionButton = $("verifyButton");
const resetForm = $("resetForm");

function show(message, type = "") {
  status.textContent = message;
  status.className = "verify-status" + (type ? " " + type : "");
}
function setAction(heading, explanation, buttonText) {
  title.textContent = heading;
  description.textContent = explanation;
  actionButton.textContent = buttonText;
}
function fail(message) {
  actionButton.disabled = true;
  resetForm.classList.add("verify-hidden");
  show(message, "error");
}

if (!actionCode || !mode) {
  fail("Bağlantı eksik veya hatalı. HakoSupport'a dönüp işlemi yeniden başlat.");
} else if (mode === "resetPassword") {
  setAction("Yeni şifre belirle", "Hesabın için yeni bir şifre oluştur.", "Şifre yenile");
  actionArea.classList.add("verify-hidden");
  resetForm.classList.remove("verify-hidden");

  try {
    const email = await verifyPasswordResetCode(auth, actionCode);
    description.textContent = email + " hesabı için yeni bir şifre belirle.";
  } catch (error) {
    fail("Şifre yenileme bağlantısı geçersiz, süresi dolmuş veya daha önce kullanılmış. Yeni bir şifre sıfırlama bağlantısı iste.");
  }

  resetForm.addEventListener("submit", async event => {
    event.preventDefault();
    const password = $("newPassword").value;
    const confirmation = $("confirmPassword").value;
    if (password.length < 6) {
      show("Şifre en az 6 karakter olmalı.", "error");
      return;
    }
    if (password !== confirmation) {
      show("Girdiğin şifreler eşleşmiyor.", "error");
      return;
    }
    const button = $("resetButton");
    button.disabled = true;
    button.textContent = "Şifre güncelleniyor...";
    try {
      await confirmPasswordReset(auth, actionCode, password);
      resetForm.classList.add("verify-hidden");
      show("Şifren başarıyla yenilendi. Artık yeni şifrenle giriş yapabilirsin.", "success");
    } catch (error) {
      show("Şifre yenilenemedi: " + (error.code || "Bilinmeyen hata"), "error");
      button.disabled = false;
      button.textContent = "Tekrar dene";
    }
  });
} else if (mode === "verifyEmail") {
  setAction("E-posta adresini doğrula", "E-posta adresini doğrulamak için aşağıdaki butona bas.", "E-postamı doğrula");
} else if (mode === "verifyAndChangeEmail") {
  setAction("Yeni e-posta adresini doğrula", "E-posta adresi değişikliğini tamamlamak için devam et.", "Yeni e-postamı doğrula");
} else if (mode === "recoverEmail") {
  setAction("E-posta değişikliğini geri al", "Hesabının önceki e-posta adresini geri yüklemek için devam et.", "Değişikliği geri al");
  try {
    const info = await checkActionCode(auth, actionCode);
    if (info.data?.email) description.textContent = info.data.email + " adresine geri dönmek için devam et.";
  } catch (error) {
    fail("Bu geri alma bağlantısı geçersiz veya süresi dolmuş.");
  }
} else {
  fail("Bu bağlantı türü HakoSupport tarafından desteklenmiyor.");
}

actionButton.addEventListener("click", async () => {
  if (!actionCode || actionButton.disabled || !["verifyEmail", "verifyAndChangeEmail", "recoverEmail"].includes(mode)) return;
  actionButton.disabled = true;
  actionButton.textContent = "İşlem yapılıyor...";
  show("İşlemin tamamlanması bekleniyor...");
  try {
    await applyActionCode(auth, actionCode);
    actionArea.classList.add("verify-hidden");
    const message = mode === "recoverEmail"
      ? "Önceki e-posta adresin geri yüklendi. Güvenliğin için hesabına giriş yapıp bilgilerini kontrol et."
      : mode === "verifyAndChangeEmail"
        ? "Yeni e-posta adresin başarıyla doğrulandı."
        : "E-posta adresin başarıyla doğrulandı. Artık HakoSupport'a dönüp giriş yapabilirsin.";
    show(message, "success");
  } catch (error) {
    show("İşlem tamamlanamadı: " + (error.code || "Bilinmeyen hata") + ". Bağlantı süresi dolmuş veya daha önce kullanılmış olabilir.", "error");
    actionButton.disabled = false;
    actionButton.textContent = "Tekrar dene";
  }
});
