import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const siteId = document.body.dataset.siteId || "hakosupport";
const app = initializeApp(firebaseConfig, "site-notice-" + siteId);
const db = getFirestore(app);
const noticeRef = doc(db, "siteNotices", siteId);

const style = document.createElement("style");
style.textContent = `
#hakoSiteNotice{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;background:rgba(7,15,29,.78);backdrop-filter:blur(7px);font-family:system-ui,-apple-system,Segoe UI,sans-serif}
#hakoSiteNotice[hidden]{display:none}
#hakoSiteNotice .notice-card{width:min(560px,100%);padding:28px;border-radius:20px;background:#fff;color:#17243a;box-shadow:0 24px 80px rgba(0,0,0,.35);border-top:7px solid #e0a126}
#hakoSiteNotice[data-type="technical"] .notice-card{border-top-color:#d97706}
#hakoSiteNotice[data-type="critical"] .notice-card{border-top-color:#dc2626}
#hakoSiteNotice .notice-tag{font-size:11px;font-weight:850;letter-spacing:.12em;text-transform:uppercase;color:#64748b}
#hakoSiteNotice h2{font-size:clamp(22px,5vw,30px);line-height:1.2;margin:10px 0}
#hakoSiteNotice p{font-size:15px;line-height:1.65;white-space:pre-wrap;margin:12px 0}
#hakoSiteNotice .notice-time{font-size:12px;color:#64748b}
#hakoSiteNotice button{margin-top:14px;border:0;border-radius:11px;padding:12px 18px;background:#166534;color:white;font-weight:800;cursor:pointer}
@media(prefers-color-scheme:dark){#hakoSiteNotice .notice-card{background:#111c16;color:#eef8f0}#hakoSiteNotice .notice-time{color:#a8b9ac}}
`;
document.head.append(style);
const overlay = document.createElement("div");
overlay.id = "hakoSiteNotice";
overlay.hidden = true;
overlay.innerHTML = '<section class="notice-card" role="dialog" aria-modal="true" aria-labelledby="hakoNoticeTitle"><div class="notice-tag">SİSTEM BİLGİLENDİRMESİ</div><h2 id="hakoNoticeTitle"></h2><p id="hakoNoticeMessage"></p><div class="notice-time" id="hakoNoticeTime"></div><button type="button" id="hakoNoticeClose">Anladım</button></section>';
document.body.append(overlay);
overlay.querySelector("#hakoNoticeClose").addEventListener("click",()=>{overlay.hidden=true;});
let latestSignature="";
onSnapshot(noticeRef,snap=>{
 if(!snap.exists()){overlay.hidden=true;return;}
 const data=snap.data(),now=Date.now();
 const start=data.startsAt?.toDate?.().getTime?.()||0;
 const end=data.endsAt?.toDate?.().getTime?.()||0;
 if(data.active!==true||!start||!end||now<start||now>=end){overlay.hidden=true;return;}
 const signature=[data.updatedAt?.toMillis?.()||"",data.title||"",data.message||""].join("|");
 if(signature!==latestSignature){latestSignature=signature;overlay.hidden=false;}
 overlay.dataset.type=data.type||"maintenance";
 overlay.querySelector("#hakoNoticeTitle").textContent=data.title||"Teknik bilgilendirme";
 overlay.querySelector("#hakoNoticeMessage").textContent=data.message||"Bu sitede geçici bir çalışma yürütülüyor.";
 overlay.querySelector("#hakoNoticeTime").textContent="Planlanan bitiş: "+new Date(end).toLocaleString("tr-TR");
},err=>console.warn("Hako site notice could not load:",err));
