// HAKO global maintenance notice — REST polling avoids SDK/listener startup failures.
const FIREBASE_API_KEY = "AIzaSyCfylpOZHqHk_FlsX3U7e6iyIF5HXcVR6U";
const FIRESTORE_BASE = "https://firestore.googleapis.com/v1/projects/hakosupport-5cd3f/databases/(default)/documents/siteNotices/";
const siteId = document.body?.dataset?.siteId;

function isHakoSupportAdmin() {
  const matches = user =>
    String(user?.email || "").toLowerCase() === "alimiranerr@gmail.com" &&
    user?.emailVerified === true;
  try {
    // Use the live Firebase session first; Auth may be stored in IndexedDB.
    if (matches(window.MMCloud?.user)) return true;
    if (window.MMCloud?.admin === true) return true;
    if (window.firebase?.apps?.length && matches(window.firebase.auth().currentUser)) return true;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("firebase:authUser:") || !key.endsWith(":[DEFAULT]")) continue;
      const user = JSON.parse(localStorage.getItem(key) || "null");
      if (matches(user)) return true;
    }
  } catch (_) {}
  return false;
}

if (siteId && !isHakoSupportAdmin()) {
  const style = document.createElement("style");
  style.textContent = `
    #hakoSiteNotice{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:18px;background:rgba(5,10,20,.88);backdrop-filter:blur(8px);font-family:system-ui,-apple-system,Segoe UI,sans-serif;overflow:auto}
    #hakoSiteNotice[hidden]{display:none}
    html.hako-notice-open, body.hako-notice-open{overflow:hidden!important;overscroll-behavior:none!important;touch-action:none!important}
    body.hako-notice-open{position:relative}
    body.hako-notice-open>*:not(#hakoSiteNotice),
    body.hako-notice-open>*:not(#hakoSiteNotice) *{animation-play-state:paused!important;transition:none!important;scroll-behavior:auto!important}
    #hakoSiteNotice:not([hidden]){position:fixed!important;inset:0!important;z-index:2147483647!important;touch-action:auto!important}
    #hakoSiteNotice .notice-card{box-sizing:border-box;width:min(620px,100%);max-height:94vh;overflow:auto;padding:clamp(18px,4vw,30px);border-radius:22px;background:#fff;color:#17243a;box-shadow:0 24px 80px rgba(0,0,0,.4);border-top:7px solid #e0a126}
    #hakoSiteNotice[data-type="technical"] .notice-card{border-top-color:#d97706}
    #hakoSiteNotice[data-type="critical"] .notice-card{border-top-color:#dc2626}
    #hakoSiteNotice .notice-tag{font-size:11px;font-weight:850;letter-spacing:.12em;text-transform:uppercase;color:#64748b}
    #hakoSiteNotice .notice-art{display:block;width:100%;max-height:230px;object-fit:contain;margin:0 auto 12px;border-radius:14px}
    #hakoSiteNotice h2{font-size:clamp(22px,5vw,30px);line-height:1.2;margin:10px 0}
    #hakoSiteNotice .notice-summary{font-size:15px;line-height:1.65;white-space:pre-wrap;margin:12px 0}
    #hakoSiteNotice .notice-extra{font-size:14px;line-height:1.65;white-space:pre-wrap;margin:12px 0 0;padding:14px 16px;border-radius:13px;background:#edf2f7;color:#26364b;border:1px solid #d9e2ec}
    #hakoSiteNotice .notice-time{font-size:12px;color:#64748b;margin-top:14px}
    @media(prefers-color-scheme:dark){#hakoSiteNotice .notice-card{background:#111c2b;color:#eef4ff}#hakoSiteNotice .notice-time{color:#a8b9cc}#hakoSiteNotice .notice-extra{background:#1d2b3d;color:#e8f0fb;border-color:#33465e}}
  `;
  document.head.append(style);
  const overlay = document.createElement("div");
  overlay.id = "hakoSiteNotice";
  overlay.hidden = true;
  overlay.innerHTML = '<section class="notice-card" role="dialog" aria-modal="true" aria-labelledby="hakoNoticeTitle"><img class="notice-art" src="https://raw.githubusercontent.com/alimiranerr-arch/MatHako2.6.8A1/main/helpy-teknik-onarim.gif" alt="Bakım çalışması animasyonu"><div class="notice-tag">SİSTEM BİLGİLENDİRMESİ</div><h2 id="hakoNoticeTitle"></h2><p class="notice-summary" id="hakoNoticeSummary"></p><div class="notice-extra" id="hakoNoticeExtra" hidden></div><div class="notice-time" id="hakoNoticeTime"></div></section>';
  document.body.append(overlay);

  let expiryTimer = null;
  let lastNoticeKey = "";
  const value = (field, type) => field && field[type] !== undefined ? field[type] : undefined;
  const timestamp = field => {
    const raw = value(field, "timestampValue") || value(field, "stringValue");
    const n = raw ? Date.parse(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  };

  function hideNotice() {
    overlay.hidden = true;
    document.documentElement.classList.remove("hako-notice-open");
    document.body.classList.remove("hako-notice-open");
    lastNoticeKey = "";
    if (expiryTimer) clearTimeout(expiryTimer);
    expiryTimer = null;
  }

  // Auth may finish after this independent widget has initialized.
  window.addEventListener("hako-support-auth-state", event => {
    const detail = event.detail || {};
    window.__HAKO_AUTH_USER = detail;
    if (detail.admin === true || (String(detail.email || "").toLowerCase() === "alimiranerr@gmail.com" && detail.emailVerified === true)) hideNotice();
  });
  window.addEventListener("mm-auth-ready", event => {
    const user = event.detail?.user;
    if (event.detail?.admin === true ||
        (String(user?.email || "").toLowerCase() === "alimiranerr@gmail.com" && user?.emailVerified === true)) hideNotice();
  });
  window.addEventListener("mm-admin-ready", () => { window.__HAKO_NOTICE_ADMIN = true; hideNotice(); });

  function scheduleExpiry(end) {
    if (expiryTimer) clearTimeout(expiryTimer);
    expiryTimer = null;
    if (!end) return;
    const remaining = end - Date.now();
    if (remaining <= 0) { hideNotice(); return; }
    // Browsers clamp timers above 2^31-1 ms; reschedule instead of hiding early.
    const MAX_TIMEOUT = 2147483647;
    expiryTimer = setTimeout(() => {
      if (Date.now() >= end) hideNotice();
      else scheduleExpiry(end);
    }, Math.min(remaining, MAX_TIMEOUT));
  }

  function showNotice(data) {
    const title = data.title || "Bakım Molası";
    const message = data.message || "Sistem üzerinde geçici bir çalışma yürütülüyor. Lütfen daha sonra tekrar deneyin.";
    const end = data.endsAtMs || 0;
    const key = [title, message, data.type, end].join("|");
    if (key !== lastNoticeKey) {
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
      overlay.querySelector("#hakoNoticeTime").textContent = end
        ? "Planlanan bitiş: " + new Date(end).toLocaleString("tr-TR")
        : "Yönetici bitirene kadar bakım bildirimi etkin kalacak.";
      lastNoticeKey = key;
    }
    overlay.hidden = false;
    document.documentElement.classList.add("hako-notice-open");
    document.body.classList.add("hako-notice-open");
    scheduleExpiry(end);
  }

  async function refreshNotice() {
    if (!document.body.contains(overlay)) return;
    if (isHakoSupportAdmin() || window.MMCloud?.admin === true || window.__HAKO_NOTICE_ADMIN === true || window.__HAKO_AUTH_USER?.admin === true || (String(window.__HAKO_AUTH_USER?.email || "").toLowerCase() === "alimiranerr@gmail.com" && window.__HAKO_AUTH_USER?.emailVerified === true)) { hideNotice(); return; }
    try {
      const url = FIRESTORE_BASE + encodeURIComponent(siteId) + "?key=" + encodeURIComponent(FIREBASE_API_KEY);
      const response = await fetch(url, { cache: "no-store" });
      if (response.status === 404) { hideNotice(); return; }
      if (!response.ok) throw new Error("Firestore HTTP " + response.status);
      const doc = await response.json();
      const fields = doc.fields || {};
      if (value(fields.active, "booleanValue") !== true) { hideNotice(); return; }
      const start = timestamp(fields.startsAt);
      const end = timestamp(fields.endsAt);
      if ((start && Date.now() < start) || (end && Date.now() >= end)) { hideNotice(); return; }
      showNotice({
        title: value(fields.title, "stringValue"),
        message: value(fields.message, "stringValue"),
        type: value(fields.type, "stringValue"),
        endsAtMs: end
      });
    } catch (err) {
      // Keep any currently visible notice in place; log a useful diagnostic.
      console.error("[HAKO bakım bildirimi] Firestore okunamadı:", err);
    }
  }

  refreshNotice();
  setInterval(refreshNotice, 12000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshNotice();
  });
}
