import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Shared notice source: HakoSupport Firebase. Public read is limited to a known siteNotices/{siteId} document.
const firebaseConfig = {
  apiKey: "AIzaSyCfylpOZHqHk_FlsX3U7e6iyIF5HXcVR6U",
  authDomain: "hakosupport-5cd3f.firebaseapp.com",
  projectId: "hakosupport-5cd3f",
  storageBucket: "hakosupport-5cd3f.firebasestorage.app",
  messagingSenderId: "109627247308",
  appId: "1:109627247308:web:5a2ba2d6ff7fd4fee89069"
};

const siteId = document.body.dataset.siteId;

// HakoSupport admin bypass: Firebase Auth stores the signed-in user's session
// in same-origin localStorage. This only bypasses the visual notice; it is not
// an authorization check for protected data or admin actions.
function isHakoSupportAdmin() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("firebase:authUser:") || !key.endsWith(":[DEFAULT]")) continue;
      const user = JSON.parse(localStorage.getItem(key) || "null");
      if (String(user?.email || "").toLowerCase() === "alimiranerr@gmail.com" && user?.emailVerified !== false) return true;
    }
  } catch (_) {}
  return false;
}
if (siteId && !isHakoSupportAdmin()) {
  const app = initializeApp(firebaseConfig, "hako-global-notice-" + siteId);
  const db = getFirestore(app);
  const noticeRef = doc(db, "siteNotices", siteId);
  const style = document.createElement("style");
  style.textContent = `
    #hakoSiteNotice{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:18px;background:rgba(5,10,20,.84);backdrop-filter:blur(8px);font-family:system-ui,-apple-system,Segoe UI,sans-serif;overflow:auto}
    #hakoSiteNotice[hidden]{display:none}
    #hakoSiteNotice .notice-card{box-sizing:border-box;width:min(620px,100%);max-height:94vh;overflow:auto;padding:clamp(18px,4vw,30px);border-radius:22px;background:#fff;color:#17243a;box-shadow:0 24px 80px rgba(0,0,0,.4);border-top:7px solid #e0a126}
    #hakoSiteNotice[data-type="technical"] .notice-card{border-top-color:#d97706}
    #hakoSiteNotice[data-type="critical"] .notice-card{border-top-color:#dc2626}
    #hakoSiteNotice .notice-tag{font-size:11px;font-weight:850;letter-spacing:.12em;text-transform:uppercase;color:#64748b}
    #hakoSiteNotice .notice-art{display:block;width:100%;max-height:230px;object-fit:contain;margin:0 auto 12px;border-radius:14px}
    #hakoSiteNotice h2{font-size:clamp(22px,5vw,30px);line-height:1.2;margin:10px 0}
    #hakoSiteNotice .notice-summary{font-size:15px;line-height:1.65;white-space:pre-wrap;margin:12px 0}
    #hakoSiteNotice .notice-extra{font-size:14px;line-height:1.65;white-space:pre-wrap;margin:12px 0 0;padding:14px 16px;border-radius:13px;background:#edf2f7;color:#26364b;border:1px solid #d9e2ec}
    #hakoSiteNotice .notice-time{font-size:12px;color:#64748b;margin-top:14px}
    #hakoSiteNotice button{margin-top:16px;border:0;border-radius:11px;padding:12px 18px;background:#166534;color:white;font-weight:800;cursor:pointer}
    @media(prefers-color-scheme:dark){#hakoSiteNotice .notice-card{background:#111c2b;color:#eef4ff}#hakoSiteNotice .notice-time{color:#a8b9cc}#hakoSiteNotice .notice-extra{background:#1d2b3d;color:#e8f0fb;border-color:#33465e}}
  `;
  document.head.append(style);
  const overlay = document.createElement("div");
  overlay.id = "hakoSiteNotice";
  overlay.hidden = true;
  overlay.innerHTML = '<section class="notice-card" role="dialog" aria-modal="true" aria-labelledby="hakoNoticeTitle"><img class="notice-art" src="https://raw.githubusercontent.com/alimiranerr-arch/MatHako2.6.8A1/main/helpy-teknik-onarim.gif" alt="Bakım çalışması animasyonu"><div class="notice-tag">SİSTEM BİLGİLENDİRMESİ</div><h2 id="hakoNoticeTitle"></h2><p class="notice-summary" id="hakoNoticeSummary"></p><div class="notice-extra" id="hakoNoticeExtra" hidden></div><div class="notice-time" id="hakoNoticeTime"></div></section>';
  document.body.append(overlay);
  const cacheKey = "hako-global-notice-cache-" + siteId;
  let authResolved = false;
  let isSupportAdmin = false;
  let pendingNotice = null;
  let expiryTimer = null;

  function hideNotice(clearCache = false) {
    overlay.hidden = true;
    if (expiryTimer) clearTimeout(expiryTimer);
    expiryTimer = null;
    if (clearCache) {
      pendingNotice = null;
      try { localStorage.removeItem(cacheKey); } catch (_) {}
    }
  }

  function renderPendingNotice() {
    if (!authResolved && isSupportAdmin) return;
    if (isSupportAdmin || !pendingNotice?.active) {
      hideNotice(false);
      return;
    }
    const end = Number(pendingNotice.endsAtMs || 0);
    if (end && Date.now() >= end) {
      hideNotice(true);
      return;
    }
    showNotice(pendingNotice);
    if (end) {
      if (expiryTimer) clearTimeout(expiryTimer);
      expiryTimer = setTimeout(() => hideNotice(true), Math.max(0, end - Date.now()));
    }
  }

  window.addEventListener("hako-support-auth-state", event => {
    const user = event.detail || {};
    authResolved = true;
    isSupportAdmin = String(user.email || "").toLowerCase() === "alimiranerr@gmail.com" && user.emailVerified === true;
    renderPendingNotice();
  });

  function showNotice(data) {
    const title = String(data.title || "Bakım Molası");
    const message = String(data.message || "Sistem üzerinde geçici bir çalışma yürütülüyor. Lütfen daha sonra tekrar deneyin.");
    overlay.hidden = false;
    overlay.dataset.type = data.type || "maintenance";
    overlay.querySelector("#hakoNoticeTitle").textContent = title;
    const summary = overlay.querySelector("#hakoNoticeSummary");
    const extra = overlay.querySelector("#hakoNoticeExtra");
    if (message.length > 180) {
      let splitAt = message.lastIndexOf(" ", 180);
      if (splitAt < 120) splitAt = 180;
      summary.textContent = message.slice(0, splitAt).trim();
      extra.textContent = message.slice(splitAt).trim();
      extra.hidden = !extra.textContent;
    } else {
      summary.textContent = message;
      extra.textContent = "";
      extra.hidden = true;
    }
    const end = data.endsAt?.toDate?.().getTime?.() || data.endsAtMs || 0;
    overlay.querySelector("#hakoNoticeTime").textContent = end
      ? "Planlanan bitiş: " + new Date(end).toLocaleString("tr-TR")
      : "Yönetici bitirene kadar bakım bildirimi etkin kalacak.";
  }

  // Cache is held until Firebase Auth confirms whether this is the admin.
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
    if (cached?.active === true) {
      pendingNotice = cached;
      renderPendingNotice();
    }
  } catch (err) {
    console.warn("Hako notice cache could not be read:", err);
  }

  onSnapshot(noticeRef, snap => {
    if (!snap.exists()) {
      hideNotice(true);
      return;
    }
    const data = snap.data();
    if (data.active !== true) {
      hideNotice(true);
      return;
    }
    const start = data.startsAt?.toDate?.().getTime?.() || 0;
    if (start && Date.now() < start) return;

    const cachedData = {
      active: true,
      title: String(data.title || "Bakım Molası"),
      message: String(data.message || "Sistem üzerinde geçici bir çalışma yürütülüyor. Lütfen daha sonra tekrar deneyin."),
      type: data.type || "maintenance",
      endsAtMs: data.endsAt?.toDate?.().getTime?.() || 0
    };
    const end = cachedData.endsAtMs;
    if (end && Date.now() >= end) {
      hideNotice(true);
      return;
    }
    pendingNotice = cachedData;
    try { localStorage.setItem(cacheKey, JSON.stringify(cachedData)); } catch (err) {
      console.warn("Hako notice cache could not be saved:", err);
    }
    renderPendingNotice();
  }, err => console.warn("Hako global notice could not load:", err));
}
