import { getApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";

const app = getApp();
const auth = getAuth(app);
const db = getFirestore(app);
const askHelpy = httpsCallable(getFunctions(app), "askHelpy", { timeout: 65000 });
const HELPY_GUEST_ENDPOINT = "https://hako-helpy-server.alimiranerr.workers.dev/ask";
const ERROR_CATALOG_PROMISE = fetch(new URL("./errors/catalog.json", import.meta.url), { cache: "no-store" })
  .then(response => response.ok ? response.json() : null)
  .catch(() => null);
async function findKnownError(text) {
  const catalog = await ERROR_CATALOG_PROMISE;
  if (!catalog) return null;
  const normalized = String(text || "").toUpperCase();
  const candidates = normalized.match(/(?:HAKO|AQUA|ORVEX)-\d{4}|(?:CODE:)?\d{4}/g) || [];
  for (const candidate of candidates) {
    const code = candidate.replace(/^CODE:/, "");
    for (const site of catalog.sites || []) {
      const item = (site.codes || []).find(entry => entry.code.toUpperCase() === code);
      if (item) return { site: site.name, ...item };
    }
  }
  return null;
}
async function askHelpyGuest(messages) {
  const response = await fetch(HELPY_GUEST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.message || "Helpy şu anda yanıt veremiyor.");
    error.code = data?.error || "worker/error";
    throw error;
  }
  return { data };
}
const getHelpyQuota = httpsCallable(getFunctions(app), "getHelpyQuota");
const submitHelpyQuotaRequest = httpsCallable(getFunctions(app), "submitHelpyQuotaRequest");
const OWNER_EMAIL = "alimiranerr@gmail.com";
const GUEST_DEMO_END = new Date("2026-11-26T00:31:09+03:00").getTime();
let guestMode = false;
let guestRemaining = null;
const ROOT = "https://raw.githubusercontent.com/alimiranerr-arch/MalzemeSevkiyatDeposuHAKO/main/";

const poses = {
  idle: { file: "09_keyifli.gif", alt: "Helpy keyifli" },
  asking: { file: "02_soru_soran.gif", alt: "Helpy soru soruyor" },
  thinking: { file: "04_fikir_bulan.gif", alt: "Helpy fikir buluyor" },
  confused: { file: "03_kafasi_karisik.gif", alt: "Helpy düşünüyor" },
  noting: { file: "05_not_alan.gif", alt: "Helpy not alıyor" },
  bored: { file: "06_sikilan.gif", alt: "Helpy bekliyor" },
  surprised: { file: "07_sasiran.gif", alt: "Helpy şaşırdı" },
  happy: { file: "08_mutlu.gif", alt: "Helpy mutlu" },
  dreaming: { file: "01_hayal_kuran.gif", alt: "Helpy hayal kuruyor" }
};

let history = [];
let ready = false;
let busy = false;
let quotaInfo = null;

function addStyles() {
  if (document.getElementById("helpyStyles")) return;
  const style = document.createElement("style");
  style.id = "helpyStyles";
  style.textContent = `
    #helpyLauncher{position:fixed;right:26px;bottom:24px;z-index:1000;border:0;border-radius:18px;background:#fff;color:#17213b;padding:11px 20px 11px 12px;display:flex;align-items:center;gap:12px;box-shadow:0 12px 34px #17264b25;border:1px solid #e5e9f1;cursor:pointer;font:750 15px system-ui;letter-spacing:.1px}
    #helpyLauncher img{width:52px;height:52px;object-fit:contain;border-radius:14px;background:#fff}
    #helpyPanel{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:1001;width:min(1160px,calc(100vw - 64px));height:min(880px,calc(100vh - 64px));background:#fff;border:1px solid #dfe5f1;border-radius:26px;box-shadow:0 28px 100px #101d3b55;display:flex;flex-direction:column;overflow:hidden;color:#17213b}
    #helpyPanel[hidden],#helpyLauncher[hidden]{display:none}
    .helpy-head{position:relative;background:linear-gradient(115deg,#142347,#304d88);color:#fff;padding:18px 24px;display:flex;align-items:center;gap:16px;min-height:100px}
    .helpy-head img{width:68px;height:68px;object-fit:contain;background:#fff;border-radius:18px;padding:3px}
    .helpy-head strong{display:block;font-size:21px;letter-spacing:.2px}.helpy-head small{display:block;color:#d6def2;font-size:12px;margin-top:4px}
    .helpy-head-actions{position:absolute;top:18px;right:24px;display:flex;gap:9px}
    #helpySettingsBtn,#helpyClose{border:1px solid #ffffff35;background:#ffffff18;color:#fff;border-radius:11px;padding:10px 13px;cursor:pointer;font-weight:700}
    #helpySettings{position:absolute;right:78px;top:82px;z-index:5;width:230px;padding:15px;background:#fff;color:#17213b;border:1px solid #dfe5f1;border-radius:16px;box-shadow:0 14px 40px #101d3b30}
    #helpySettings[hidden]{display:none}
    .helpy-settings-title{font-size:13px;font-weight:800;margin-bottom:10px}
    .helpy-theme-choice{width:100%;display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #e2e6ee;background:#fff;color:#26324a;border-radius:10px;margin-top:7px;text-align:left;font-weight:700;cursor:pointer}
    .helpy-theme-choice[aria-pressed="true"]{border-color:#4868a8;background:#edf2ff}
    .helpy-theme-dot{width:18px;height:18px;border-radius:50%;border:1px solid #aab2c0;display:inline-block}
    #helpyMessages{flex:1;overflow:auto;padding:26px clamp(18px,4vw,54px);background:#f5f7fb}
    .helpy-msg{max-width:min(78%,760px);white-space:pre-wrap;overflow-wrap:anywhere;padding:15px 18px;margin:13px 0;border-radius:17px;font:15px/1.65 system-ui}
    .helpy-msg.bot{background:#fff;border:1px solid #e5e9f1;box-shadow:0 3px 12px #15264b08}.helpy-msg.user{margin-left:auto;background:#e5edff;border:1px solid #d6e1fb}
    .helpy-status{padding:10px 24px;color:#71809e;font:12px system-ui;min-height:34px;background:#fff}
    #helpyForm{display:flex;gap:12px;padding:17px 22px 20px;border-top:1px solid #e7eaf2;background:#fff}
    #helpyInput{min-width:0;flex:1;border:1px solid #d7deea;border-radius:14px;padding:16px 18px;font:15px system-ui;outline:none}
    #helpySend{border:0;border-radius:13px;background:#263e78;color:#fff;padding:0 28px;font-weight:800;font-size:14px;cursor:pointer}
    #helpySend:disabled{opacity:.55;cursor:wait}
    #helpyQuota{padding:10px 24px;color:#53617d;background:#fff;font:12px system-ui;border-top:1px solid #edf0f6}
    #helpyQuotaActions{padding:0 22px 12px;background:#fff}
    #helpyQuotaActions[hidden],#helpyQuotaForm[hidden]{display:none}
    #helpyQuotaToggle,#helpyQuotaRefresh{border:0;background:#eef2ff;color:#263e78;border-radius:9px;padding:9px 13px;font-weight:700;cursor:pointer;margin-right:7px}
    #helpyQuotaForm{display:grid;gap:8px;margin-top:9px}
    #helpyQuotaReason{width:100%;box-sizing:border-box;min-height:62px;resize:vertical;border:1px solid #dfe4ee;border-radius:9px;padding:10px;font:13px system-ui}
    #helpyQuotaSubmit{border:0;border-radius:9px;background:#263e78;color:#fff;padding:10px;font-weight:700;cursor:pointer}
    #helpyPanel[data-theme="dark"]{background:#080d0a;color:#effff3;border-color:#1d5a36;box-shadow:0 28px 100px #000b}
    #helpyPanel[data-theme="dark"] .helpy-head{background:linear-gradient(120deg,#050805 0%,#0c2617 58%,#14532d 100%);color:#f0fff4}\n    #helpyPanel[data-theme="dark"] .helpy-head small{color:#a7e8bd}\n    #helpyPanel[data-theme="dark"] #helpyMessages{background:#0b120e}
    #helpyPanel[data-theme="dark"] .helpy-msg.bot{background:#121d16;border-color:#244b32;color:#effff3}
    #helpyPanel[data-theme="dark"] .helpy-msg.user{background:#16452a;border-color:#267344;color:#f2fff5}
    #helpyPanel[data-theme="dark"] .helpy-status,#helpyPanel[data-theme="dark"] #helpyQuota,#helpyPanel[data-theme="dark"] #helpyQuotaActions,#helpyPanel[data-theme="dark"] #helpyForm{background:#080e0a;color:#c7e8d0;border-color:#23452e}
    #helpyPanel[data-theme="dark"] #helpyInput,#helpyPanel[data-theme="dark"] #helpyQuotaReason{background:#101a13;color:#f2fff5;border-color:#28623b}
    #helpyPanel[data-theme="dark"] #helpySend{background:linear-gradient(115deg,#166534,#22a052);color:#fff}\n    #helpyPanel[data-theme="dark"] #helpyQuotaToggle,#helpyPanel[data-theme="dark"] #helpyQuotaRefresh{background:#153b25;color:#caffd8}\n    #helpyPanel[data-theme="dark"] #helpyQuotaSubmit{background:#18743b;color:#fff}\n    #helpyPanel[data-theme="dark"] #helpySettings{background:#101a13;color:#effff3;border-color:#285238}\n    #helpyPanel[data-theme="dark"] .helpy-theme-choice{background:#111d15;color:#effff3;border-color:#2b4c35}\n    #helpyPanel[data-theme="dark"] .helpy-theme-choice[aria-pressed="true"]{background:#17472a;border-color:#36a45c}
    #helpyPanel[data-theme="monochrome"]{background:#fff;color:#000;border:2px solid #000}
    #helpyPanel[data-theme="monochrome"] .helpy-head{background:#000;color:#fff}\n    #helpyPanel[data-theme="monochrome"] .helpy-head small{color:#ddd}
    #helpyPanel[data-theme="monochrome"] #helpyMessages{background:#f1f1f1}
    #helpyPanel[data-theme="monochrome"] .helpy-msg.bot{background:#fff;color:#000;border:1px solid #aaa;box-shadow:none}
    #helpyPanel[data-theme="monochrome"] .helpy-msg.user{background:#dedede;color:#000;border:1px solid #888}
    #helpyPanel[data-theme="monochrome"] .helpy-status,#helpyPanel[data-theme="monochrome"] #helpyQuota,#helpyPanel[data-theme="monochrome"] #helpyQuotaActions,#helpyPanel[data-theme="monochrome"] #helpyForm{background:#fff;color:#111;border-color:#bbb}
    #helpyPanel[data-theme="monochrome"] #helpySend{background:#000;color:#fff}\n    #helpyPanel[data-theme="monochrome"] #helpySettings{background:#fff;color:#000;border-color:#000}\n    #helpyPanel[data-theme="monochrome"] .helpy-theme-choice{background:#fff;color:#000;border-color:#999}\n    #helpyPanel[data-theme="monochrome"] .helpy-theme-choice[aria-pressed="true"]{background:#e5e5e5;border-color:#000}\n    #helpyPanel[data-theme="monochrome"] #helpyQuotaToggle,#helpyPanel[data-theme="monochrome"] #helpyQuotaRefresh,#helpyPanel[data-theme="monochrome"] #helpyQuotaSubmit{background:#000;color:#fff}
    @media(max-width:640px){#helpyLauncher{right:14px;bottom:14px}#helpyPanel{width:calc(100vw - 16px);height:calc(100vh - 16px);border-radius:17px}.helpy-head{padding:13px 14px;min-height:82px}.helpy-head-actions{top:12px;right:12px}.helpy-head img{width:52px;height:52px}.helpy-head strong{font-size:18px}.helpy-head small{font-size:10px}.helpy-msg{max-width:92%;font-size:14px;padding:12px 14px}#helpyForm{padding:12px}#helpySend{padding:0 17px}#helpySettings{right:12px;top:72px}}
  `;
  document.head.append(style);
}

function buildWidget() {
  if (document.getElementById("helpyPanel")) return;
  addStyles();
  const launcher = document.createElement("button");
  launcher.id = "helpyLauncher";
  launcher.type = "button";
  launcher.hidden = true;
  launcher.innerHTML = `<img src="${ROOT + poses.idle.file}" alt="" loading="lazy"><span>Helpy'ye sor</span>`;
  const panel = document.createElement("section");
  panel.id = "helpyPanel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Helpy teknik destek sohbeti");
  panel.innerHTML = `
    <header class="helpy-head">
      <img id="helpyMascot" src="${ROOT + poses.idle.file}" alt="Helpy">
      <div><strong>H.E.L.P.Y</strong><small id="helpySubtitle">Akıllı teknik destek asistanı · Çevrim içi</small></div>
      <div class="helpy-head-actions"><button id="helpySettingsBtn" type="button" aria-expanded="false">⚙ Ayarlar</button><button id="helpyClose" type="button" aria-label="Kapat">✕</button></div>
    </header>
    <aside id="helpySettings" hidden><div class="helpy-settings-title">Görünüm ayarları</div>
      <button class="helpy-theme-choice" type="button" data-theme-choice="light"><span class="helpy-theme-dot" style="background:#fff"></span>Açık tema</button>
      <button class="helpy-theme-choice" type="button" data-theme-choice="dark"><span class="helpy-theme-dot" style="background:#252a33"></span>Koyu tema</button>
      
    </aside>
    <div id="helpyMessages" aria-live="polite"></div>
    <div id="helpyQuota">Günlük mesaj hakkı kontrol ediliyor…</div>
    <div id="helpyQuotaActions" hidden><button id="helpyQuotaRefresh" type="button">Kota durumunu yenile</button><button id="helpyQuotaToggle" type="button">Daha fazla hak talep et</button><form id="helpyQuotaForm" hidden><textarea id="helpyQuotaReason" maxlength="500" minlength="15" placeholder="Ek mesaja neden ihtiyaç duyduğunu açıkla (15-500 karakter)." required></textarea><button id="helpyQuotaSubmit" type="submit">Yöneticiye gönder</button></form></div>
    <div id="helpyStatus" class="helpy-status">Yalnızca teknik destek için buradayım.</div>
    <form id="helpyForm"><input id="helpyInput" maxlength="1200" autocomplete="off" placeholder="Hatanı veya sorununu yaz..." required><button id="helpySend" type="submit">Gönder</button></form>`;
  document.body.append(launcher, panel);
  const mascot = document.getElementById("helpyMascot");
  let moodTimer = null;
  const imageCache = new Map();
  // GIF'leri önceden yükle: ilk ruh hâli değişiminde boş/önceki kare görünmesin.
  Object.entries(poses).forEach(([mood, pose]) => {
    const image = new Image();
    image.src = ROOT + encodeURIComponent(pose.file);
    imageCache.set(mood, image);
  });
  const setMood = (mood) => {
    const pose = poses[mood] || poses.idle;
    if (moodTimer) {
      window.clearTimeout(moodTimer);
      moodTimer = null;
    }
    if (mascot.dataset.mood === mood) return;
    // Her geçişte GIF'i yeniden başlat; başlık ve açma düğmesi aynı pozu göstersin.
    const animatedSrc = ROOT + encodeURIComponent(pose.file) + "?v=" + encodeURIComponent(mood) + "-" + Date.now();
    const applyImage = (img, fallbackPose) => {
      if (!img) return;
      img.onerror = () => {
        img.onerror = null;
        img.src = ROOT + encodeURIComponent(fallbackPose.file);
        img.alt = fallbackPose.alt;
      };
      img.src = animatedSrc;
      img.alt = pose.alt;
    };
    mascot.dataset.mood = mood;
    applyImage(mascot, poses.idle);
    applyImage(launcher.querySelector("img"), poses.idle);
  };
  const addMessage = (role, text) => {
    const el = document.createElement("div");
    el.className = "helpy-msg " + (role === "user" ? "user" : "bot");
    el.textContent = text;
    document.getElementById("helpyMessages").append(el);
    document.getElementById("helpyMessages").scrollTop = document.getElementById("helpyMessages").scrollHeight;
  };
  launcher.addEventListener("click", () => {
    panel.hidden = false; launcher.hidden = true; setMood("happy");
    if (!document.getElementById("helpyMessages").children.length) {
      addMessage("assistant", guestMode ? "Merhaba! Ben Helpy. Şu anda giriş yapmadan geçici demo olarak kullanılabiliyorum. HakoSupport ile ilgili teknik sorularını sorabilirsin. 😊" : "Merhaba! Ben Helpy. HakoSupport ile ilgili teknik sorunlarında yardımcı olabilirim. Hata kodunu yazabilir veya yaşadığın sorunu anlatabilirsin. 😊");
    }
    document.getElementById("helpyInput").focus();
  });
  document.getElementById("helpyClose").addEventListener("click", () => {
    panel.hidden = true; launcher.hidden = false; setMood("idle");
  });
  const settingsButton = document.getElementById("helpySettingsBtn");
  const settingsMenu = document.getElementById("helpySettings");
  const applyTheme = (theme) => {
    const allowed = ["light", "dark"];
    const selected = allowed.includes(theme) ? theme : "light";
    panel.dataset.theme = selected;
    try { localStorage.setItem("helpy-theme", selected); } catch {}
    document.querySelectorAll("[data-theme-choice]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.themeChoice === selected));
    });
  };
  let savedTheme = "light";
  try { savedTheme = localStorage.getItem("helpy-theme") || "light"; } catch {}
  applyTheme(savedTheme);
  settingsButton.addEventListener("click", () => {
    settingsMenu.hidden = !settingsMenu.hidden;
    settingsButton.setAttribute("aria-expanded", String(!settingsMenu.hidden));
  });
  settingsMenu.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      applyTheme(button.dataset.themeChoice);
      settingsMenu.hidden = true;
      settingsButton.setAttribute("aria-expanded", "false");
    });
  });
  document.getElementById("helpyInput").addEventListener("input", () => setMood("asking"));

  document.getElementById("helpyQuotaRefresh").addEventListener("click", async () => {
    await refreshQuota();
  });
  document.getElementById("helpyQuotaToggle").addEventListener("click", () => {
    document.getElementById("helpyQuotaForm").hidden = false;
    document.getElementById("helpyQuotaReason").focus();
  });
  document.getElementById("helpyQuotaForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const reason = document.getElementById("helpyQuotaReason").value.trim();
    const button = document.getElementById("helpyQuotaSubmit");
    if (reason.length < 15 || reason.length > 500) {
      document.getElementById("helpyQuota").textContent = "Açıklama 15-500 karakter arasında olmalı.";
      return;
    }
    button.disabled = true;
    try {
      await submitHelpyQuotaRequest({ reason, deviceInfo: { deviceType: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "Mobil" : "Masaüstü", platform: navigator.userAgentData?.platform || navigator.platform || "Bilinmiyor", browser: /Edg\//.test(navigator.userAgent) ? "Edge" : /Chrome\//.test(navigator.userAgent) ? "Chrome" : /Firefox\//.test(navigator.userAgent) ? "Firefox" : /Safari\//.test(navigator.userAgent) ? "Safari" : "Diğer", language: navigator.language || "", userAgent: navigator.userAgent || "" } });
      document.getElementById("helpyQuotaReason").value = "";
      document.getElementById("helpyQuotaForm").hidden = true;
      document.getElementById("helpyQuota").textContent = "Kota talebin yöneticiye gönderildi.";
      await refreshQuota();
    } catch (error) {
      document.getElementById("helpyQuota").textContent = error?.message || "Kota talebi gönderilemedi.";
    } finally {
      button.disabled = false;
    }
  });
  document.getElementById("helpyForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = document.getElementById("helpyInput");
    const text = input.value.trim();
    if (!text || busy || !ready) return;

    // Basit selamlaşmaları yapay zekâ servisine göndermeden karşıla.
    if (/^(merhaba|selam|selamlar|iyi günler|günaydın|iyi akşamlar|iyi geceler|sa|as)$/i.test(text.replace(/[!.?]+$/g, "").trim())) {
      input.value = "";
      addMessage("user", text);
      history.push({ role: "user", content: text });
      const greeting = "Merhaba! 😊 HakoSupport ile ilgili hangi teknik konuda yardımcı olayım?";
      history.push({ role: "assistant", content: greeting });
      addMessage("assistant", greeting);
      setMood("happy");
      document.getElementById("helpyStatus").textContent = "Teknik destek için hazırım.";
      return;
    }

    const knownError = await findKnownError(text);
    if (knownError) {
      input.value = "";
      addMessage("user", text);
      const answer = knownError.code + " · " + knownError.site + "\n" +
        knownError.title + "\n" + knownError.message + "\nÖneri: " + knownError.fix;
      history.push({ role: "user", content: text }, { role: "assistant", content: answer });
      addMessage("assistant", answer);
      setMood("happy");
      document.getElementById("helpyStatus").textContent = "Hata kodu bilgi bankasından bulundu.";
      return;
    }

    busy = true;
    document.getElementById("helpySend").disabled = true;
    input.value = "";
    addMessage("user", text);
    history.push({ role: "user", content: text });
    setMood("thinking");
    // Uzun yanıt beklerken Helpy düşünme animasyonundan not alma animasyonuna geçsin.
    moodTimer = window.setTimeout(() => {
      if (busy) setMood("noting");
    }, 2400);
    document.getElementById("helpyStatus").textContent = "Helpy çözüm arıyor…";
    try {
      const result = guestMode
        ? await askHelpyGuest(history.slice(-10))
        : await askHelpy({ messages: history.slice(-10) });
      const reply = String(result.data?.reply || "Şu anda yanıt oluşturamadım.");
      history.push({ role: "assistant", content: reply });
      addMessage("assistant", reply);
      setMood("happy");
      document.getElementById("helpyStatus").textContent = "Başka bir teknik sorun varsa yazabilirsin.";
      if (guestMode) {
        guestRemaining = Number(result.data?.guestRemaining);
        document.getElementById("helpyQuota").textContent = "3 saatlik misafir demo · Kalan mesaj: " + guestRemaining + "/8";
        document.getElementById("helpyQuotaActions").hidden = true;
      } else {
        await refreshQuota();
      }
    } catch (error) {
      const rawMessage = error?.message || "Helpy şu anda yanıt veremiyor.";
      const isInternal = error?.code === "functions/internal" || String(rawMessage).toLowerCase() === "internal";
      const message = isInternal
        ? "Helpy sunucusunda beklenmeyen bir hata oluştu. Biraz sonra tekrar deneyebilirsin."
        : rawMessage;
      addMessage("assistant", message + (isInternal ? "" : " İstersen destek talebi oluşturabilirsin."));
      setMood("confused");
      document.getElementById("helpyStatus").textContent = error?.code === "functions/resource-exhausted" ? "Günlük kota doldu" : "Bağlantı sorunu";
      if (guestMode && (error?.code === "functions/resource-exhausted" || error?.code === "resource-exhausted") && message.includes("Misafir demo mesaj sınırına")) {
        guestRemaining = 0;
        document.getElementById("helpyQuota").textContent = "Misafir demo mesaj sınırına ulaştı.";
      } else if (guestMode && error?.code === "functions/resource-exhausted") {
        document.getElementById("helpyStatus").textContent = "Biraz bekleyip tekrar deneyebilirsin.";
      } else if (!guestMode) {
        await refreshQuota();
      }
    } finally {
      busy = false;
      document.getElementById("helpySend").disabled = guestMode ? guestRemaining !== null && guestRemaining <= 0 : Boolean(quotaInfo && !quotaInfo.admin && Number(quotaInfo.totalRemaining) <= 0);
      input.focus();
    }
  });
  window.__helpySetMood = setMood;
}

buildWidget();
async function refreshQuota() {
  const quota = document.getElementById("helpyQuota");
  const actions = document.getElementById("helpyQuotaActions");
  if (!quota || !actions || !ready) return;
  try {
    const result = await getHelpyQuota();
    quotaInfo = result.data || null;
    if (quotaInfo?.admin) {
      quota.textContent = "Yönetici hesabı · Sınırsız H.E.L.P.Y mesaj hakkı";
      document.getElementById("helpySend").disabled = false;
      actions.hidden = true;
      return;
    }
    const dailyRemaining = Number(quotaInfo?.dailyRemaining) || 0;
    const bonusRemaining = Number(quotaInfo?.bonusRemaining) || 0;
    const totalRemaining = Number(quotaInfo?.totalRemaining) || 0;
    quota.textContent = "Bugünkü hak: " + dailyRemaining + "/50 · Ek hak: " + bonusRemaining;
    const exhausted = totalRemaining <= 0;
    document.getElementById("helpySend").disabled = exhausted;
    if (exhausted && quotaInfo?.pendingRequest) {
      quota.textContent += " · Kota talebin yönetici incelemesinde.";
      actions.hidden = false;
      document.getElementById("helpyQuotaToggle").hidden = true;
    } else if (exhausted) {
      actions.hidden = false;
      document.getElementById("helpyQuotaToggle").hidden = false;
    } else {
      actions.hidden = true;
      document.getElementById("helpyQuotaToggle").hidden = false;
      document.getElementById("helpyQuotaForm").hidden = true;
    }
  } catch (error) {
    quota.textContent = "Kota bilgisi alınamadı.";
    actions.hidden = true;
  }
}

onAuthStateChanged(auth, async (user) => {
  ready = false;
  quotaInfo = null;
  const launcher = document.getElementById("helpyLauncher");
  if (!user) {
    guestMode = Date.now() < GUEST_DEMO_END;
    ready = guestMode;
    guestRemaining = guestMode ? 8 : 0;
    launcher.hidden = !guestMode;
    document.getElementById("helpyPanel").hidden = true;
    if (guestMode) {
      document.getElementById("helpySubtitle").textContent = "3 saatlik misafir demo";
      document.getElementById("helpyQuota").textContent = "Misafir demo · Kalan mesaj: 8/8";
      document.getElementById("helpyQuotaActions").hidden = true;
      document.getElementById("helpyStatus").textContent = "Giriş yapmadan geçici demo erişimi.";
      window.setTimeout(() => {
        if (Date.now() >= GUEST_DEMO_END) {
          guestMode = false;
          ready = false;
          launcher.hidden = true;
          document.getElementById("helpyPanel").hidden = true;
        }
      }, Math.max(0, GUEST_DEMO_END - Date.now() + 1000));
    }
    return;
  }
  guestMode = false;
  guestRemaining = null;
  document.getElementById("helpySubtitle").textContent = "HakoSupport teknik destek";
  try {
    const admin = (user.email || "").toLowerCase() === OWNER_EMAIL && user.emailVerified;
    const snap = admin ? null : await getDoc(doc(db, "users", user.uid));
    ready = admin || (snap?.exists() && snap.data().status === "approved");
    launcher.hidden = !ready;
    if (ready) await refreshQuota();
  } catch {
    launcher.hidden = true;
    ready = false;
  }
});
