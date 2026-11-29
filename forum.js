import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc,collection,addDoc,query,orderBy,limit,onSnapshot,serverTimestamp,updateDoc,getDocs,where,collectionGroup,deleteDoc} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app),$=id=>document.getElementById(id);
const OWNER="alimiranerr@gmail.com";
const categories=[["Genel Sohbet","Toplulukla tanış, gündemden konuş."],["OCTOPUS AquaWorld","Okyanus oyunu, skorlar ve güncellemeler."],["Matematik Macerası","Matematik oyunu ve öğrenme deneyimi."],["Teknik Destek","Sorunları anlat, çözüm bul."],["Fikir ve Öneriler","Yeni özellikler ve geliştirme fikirleri."],["Duyurular","Hako projelerinden haberler."]];
let user=null,approved=false,topics=[],activeTopic=null,stopTopics=null,isOwner=false,isModerator=false,moderatorPermissions={};

function safeForumHTML(value){
 const raw=String(value||"");
 if(!/[<][a-z][^>]*>/i.test(raw))return escapeForumText(raw).replace(/\n/g,"<br>");
 const parsed=new DOMParser().parseFromString(raw,"text/html");
 const allowed=new Set(["B","STRONG","I","EM","U","S","DEL","P","BR","DIV","SPAN","H2","H3","BLOCKQUOTE","PRE","CODE","UL","OL","LI","A","IMG","HR","FONT"]);
 const clean=node=>{[...node.childNodes].forEach(child=>{if(child.nodeType===Node.COMMENT_NODE){child.remove();return}if(child.nodeType!==Node.ELEMENT_NODE)return;if(!allowed.has(child.tagName)){child.replaceWith(...child.childNodes);return}for(const attr of [...child.attributes]){const ok=(child.tagName==="A"&&["href","target","rel"].includes(attr.name))||(child.tagName==="IMG"&&["src","alt","width"].includes(attr.name))||(child.tagName==="SPAN"&&attr.name==="style"&&/^([\w\s:#;(),.'-])+$/.test(attr.value))||(child.tagName==="FONT"&&["face","color","size"].includes(attr.name));if(!ok)child.removeAttribute(attr.name)}if(child.tagName==="A"){const href=child.getAttribute("href")||"";if(!/^https?:\/\//i.test(href))child.removeAttribute("href");child.setAttribute("rel","noopener noreferrer");child.setAttribute("target","_blank")}if(child.tagName==="IMG"){const src=child.getAttribute("src")||"";if(!/^https?:\/\//i.test(src)&&!/^data:image\/(png|jpeg|webp);base64,/i.test(src))child.remove();else child.setAttribute("loading","lazy")}clean(child)})};
 clean(parsed.body);return parsed.body.innerHTML;
}
function escapeForumText(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
\nfunction show(id){$(id).classList.remove("hidden")}function hide(id){$(id).classList.add("hidden")}
function date(v){return v?.toDate?v.toDate().toLocaleString("tr-TR"):"Az önce"}
function categoryIcon(name){return ""}
function setAuthUI(){const signed=!!user;$("loginOpen").classList.toggle("hidden",signed);$("signedIn").classList.toggle("hidden",!signed);$("logout").classList.toggle("hidden",!signed);$("signedIn").textContent=signed?(approved?(user.displayName||user.email||"Profil"):(user.email+" · Onay bekleniyor")):"";if(approved)ensureProfileMenu();else $("profileMenu")?.classList.add("hidden");const guest=$("guestNotice");if(guest)guest.classList.toggle("hidden",signed);}
function can(permission){return isOwner||moderatorPermissions?.[permission]===true}
async function writeAudit(action,details={}){if(!user)return;await addDoc(collection(db,"auditLogs"),{action,actorUid:user.uid,actorEmail:user.email||"",details,createdAt:serverTimestamp()})}
function ensureProfileMenu(){
 if($("profileMenu")){refreshProfileTitles();return;}
 const css=document.createElement("style");css.textContent=`
 .forum-top{position:relative}.signed{cursor:pointer;border:1px solid #ffffff44;border-radius:10px;padding:10px 12px;background:#ffffff12}.profile-menu{position:absolute;right:70px;top:66px;z-index:30;width:270px;padding:16px;border:1px solid #e1e7f0;border-radius:16px;background:#fff;color:#182441;box-shadow:0 18px 55px #07152c30}.profile-titles{display:flex;gap:6px;margin:8px 0}.profile-title{display:inline-block;padding:4px 8px;border-radius:999px;font-size:10px;font-weight:900;letter-spacing:.4px}.profile-title.admin{background:linear-gradient(110deg,#8a5a00,#ffd76a,#a66a00);color:#241500;border:1px solid #e9bd42}.profile-title.mod{background:#e8f2ff;color:#174a82;border:1px solid #b8d4f5}.profile-menu-head small,.admin-user small,.audit-item small{display:block;color:#71809d;margin-top:5px}.profile-stats,.admin-stats{display:flex;gap:10px;margin:14px 0}.profile-stats div,.admin-stats div{flex:1;padding:12px;background:#f1f5fb;border-radius:11px}.profile-stats b,.admin-stats b{display:block;font-size:22px}.profile-stats span,.admin-stats span{font-size:11px;color:#71809d}.admin-dialog{width:min(900px,100%)}.admin-user,.audit-item{padding:13px;margin:9px 0;border:1px solid #e5eaf2;border-radius:12px;background:#fff}.admin-mod-toggle{display:flex;align-items:center;gap:8px}.admin-mod-toggle input,.admin-permissions input{width:auto;display:inline-block;margin:0}.admin-permissions{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0}.admin-permissions label{display:flex;align-items:center;gap:5px;margin:3px;font-weight:600}.danger{margin-left:8px;border:0;border-radius:9px;padding:9px 12px;background:#fee2e2;color:#991b1b;font-weight:800;cursor:pointer}.moderate-btn{margin:8px 8px 0 0;border:1px solid #f2c7c7;border-radius:8px;padding:7px 10px;background:#fff5f5;color:#9b2525;font-size:11px;font-weight:800;cursor:pointer}.audit-item p{font-size:11px;color:#52627e;overflow-wrap:anywhere}.admin-user .primary{margin-top:7px;padding:8px 12px;font-size:11px}
 `;document.head.append(css);
 
 const menu=document.createElement("section");menu.id="profileMenu";menu.className="profile-menu hidden";
 menu.innerHTML='<div class="profile-menu-head"><strong id="profileName"></strong><div id="profileTitles" class="profile-titles"></div><small id="profileEmail"></small></div><div id="profileStats" class="profile-stats">İstatistikler yükleniyor…</div><button id="profileAdminOpen" class="primary full hidden" type="button">Yönetim paneli</button><button id="profileAuditOpen" class="primary full hidden" type="button">İşlem günlüğü</button>';
 document.querySelector(".forum-top").append(menu);
 $("signedIn").setAttribute("role","button");$("signedIn").setAttribute("tabindex","0");$("signedIn").setAttribute("aria-haspopup","true");$("signedIn").setAttribute("aria-expanded","false");
 $("signedIn").onclick=async()=>{menu.classList.toggle("hidden");$("signedIn").setAttribute("aria-expanded",String(!menu.classList.contains("hidden")));if(!menu.classList.contains("hidden"))await loadProfileStats()};
 $("profileAdminOpen").onclick=()=>{menu.classList.add("hidden");openAdminPanel()};$("profileAuditOpen").onclick=()=>{menu.classList.add("hidden");openAuditPanel()};
 $("profileName").textContent=user.displayName||user.email?.split("@")[0]||"Hako üyesi";$("profileEmail").textContent=user.email||"";refreshProfileTitles();
 $("profileAdminOpen").classList.toggle("hidden",!isOwner);$("profileAuditOpen").classList.toggle("hidden",!(isOwner||can("viewAuditLogs")));
}
function refreshProfileTitles(){const root=$("profileTitles");if(!root)return;root.replaceChildren();if(isOwner){const a=document.createElement("span");a.className="profile-title admin";a.textContent="✦ HAKO · ADMIN";root.append(a)}else if(isModerator){const m=document.createElement("span");m.className="profile-title mod";m.textContent="◆ MODERATÖR";root.append(m)}}
async function loadProfileStats(){
 $("profileStats").textContent="İstatistikler yükleniyor…";
 try{
  const [ownTopics,ownReplies]=await Promise.all([
   getDocs(query(collection(db,"forumTopics"),where("authorUid","==",user.uid))),
   getDocs(query(collectionGroup(db,"replies"),where("authorUid","==",user.uid)))
  ]);
  $("profileStats").innerHTML='<div><b>'+ownTopics.size+'</b><span>Açılan konu</span></div><div><b>'+ownReplies.size+'</b><span>Yazılan yanıt</span></div>';
 }catch(e){$("profileStats").textContent="İstatistikler alınamadı: "+e.message}
}
const permissionLabels={
 hideTopics:"Konuları gizleme / geri açma",
 pinTopics:"Konuları sabitleme",
 lockTopics:"Konuları kilitleme",
 hideReplies:"Yanıtları gizleme / geri açma",
 deleteReplies:"Yanıtları silme",
 viewAuditLogs:"İşlem günlüğünü görüntüleme",
 reviewReports:"Ban şüphelileri ve uyarı incelemeleri",
 adminChat:"Yönetici–moderatör özel sohbeti"
};
function openAuditPanel(){
 if(!isOwner&&!can("viewAuditLogs"))return;
 let modal=$("auditPanelModal");
 if(!modal){modal=document.createElement("div");modal.id="auditPanelModal";modal.className="modal";modal.innerHTML='<section class="dialog admin-dialog"><button class="x" id="auditPanelClose">×</button><span class="eyebrow">HAKO MODERASYON</span><h2>İşlem günlüğü</h2><div id="profileAuditList">Yükleniyor…</div></section>';document.body.append(modal);$("auditPanelClose").onclick=()=>modal.classList.add("hidden")}
 modal.classList.remove("hidden");const root=$("profileAuditList");root.textContent="Kayıtlar yükleniyor…";
 getDocs(query(collection(db,"auditLogs"),orderBy("createdAt","desc"),limit(100))).then(snap=>{root.replaceChildren();if(snap.empty){root.textContent="Henüz işlem kaydı yok.";return}snap.forEach(s=>{const d=s.data(),item=document.createElement("article");item.className="audit-item";const title=document.createElement("strong"),meta=document.createElement("small"),detail=document.createElement("p");title.textContent=d.action||"İşlem";meta.textContent=(d.actorEmail||d.actorUid||"Bilinmeyen")+" · "+date(d.createdAt);detail.textContent=JSON.stringify(d.details||{});item.append(title,meta,detail);root.append(item)})}).catch(e=>root.textContent="Günlük yüklenemedi: "+e.message);
}
function openAdminPanel(){
 if(!isOwner)return;
 let modal=$("adminPanelModal");
 if(!modal){
  modal=document.createElement("div");modal.id="adminPanelModal";modal.className="modal";
  modal.innerHTML='<section class="dialog admin-dialog"><button class="x" id="adminPanelClose">×</button><span class="eyebrow">HAKO YÖNETİM</span><h2>Topluluk yönetimi</h2><div id="adminStats" class="admin-stats">İstatistikler yükleniyor…</div><h3>Üyeler ve moderatör yetkileri</h3><div id="adminUsers">Yükleniyor…</div><h3>İşlem günlüğü</h3><div id="adminAudit">Yükleniyor…</div></section>';
  document.body.append(modal);$("adminPanelClose").onclick=()=>modal.classList.add("hidden");
 }
 modal.classList.remove("hidden");loadAdminPanel();
}
async function loadAdminPanel(){
 const usersRoot=$("adminUsers"),auditRoot=$("adminAudit");
 usersRoot.textContent="Üyeler yükleniyor…";auditRoot.textContent="İşlem kayıtları yükleniyor…";
 try{
  const [usersSnap,topicsSnap]=await Promise.all([getDocs(collection(db,"users")),getDocs(collection(db,"forumTopics"))]);
  $("adminStats").innerHTML='<div><b>'+usersSnap.size+'</b><span>Kayıtlı üye</span></div><div><b>'+topicsSnap.size+'</b><span>Toplam konu</span></div>';
  usersRoot.replaceChildren();
  usersSnap.forEach(s=>{
   const d=s.data(),uid=s.id,row=document.createElement("article");row.className="admin-user";
   const heading=document.createElement("strong");heading.textContent=d.email||uid;
   const status=document.createElement("small");status.textContent="Durum: "+(d.status||"bilinmiyor")+(d.isModerator?" · Moderatör":"");
   row.append(heading,status);
   const isSelf=uid===user.uid;
   if(!isSelf){
    const modLabel=document.createElement("label");modLabel.className="admin-mod-toggle";
    const mod=document.createElement("input");mod.type="checkbox";mod.checked=d.isModerator===true;
    modLabel.append(mod,document.createTextNode(" Moderatör"));
    const perms=document.createElement("div");perms.className="admin-permissions";
    Object.entries(permissionLabels).forEach(([key,label])=>{const l=document.createElement("label"),cb=document.createElement("input");cb.type="checkbox";cb.checked=d.moderatorPermissions?.[key]===true;cb.disabled=!mod.checked;l.append(cb,document.createTextNode(label));perms.append(l);mod.addEventListener("change",()=>cb.disabled=!mod.checked)});
    const save=document.createElement("button");save.type="button";save.className="primary";save.textContent="Yetkileri kaydet";
    save.onclick=async()=>{save.disabled=true;try{const checks=[...perms.querySelectorAll("input")];const keys=Object.keys(permissionLabels);const next={};keys.forEach((k,i)=>next[k]=mod.checked&&checks[i].checked);await updateDoc(doc(db,"users",uid),{isModerator:mod.checked,moderatorPermissions:next,moderatorUpdatedAt:serverTimestamp(),moderatorUpdatedBy:user.uid});await writeAudit("moderator-role-updated",{targetUid:uid,email:d.email||"",isModerator:mod.checked,permissions:next});status.textContent="Yetkiler kaydedildi."; }catch(e){status.textContent="Kaydedilemedi: "+e.message}finally{save.disabled=false}};
    row.append(modLabel,perms,save);
    const ban=document.createElement("button");ban.type="button";ban.className="danger";ban.textContent=d.status==="banned"?"Yasağı kaldır":"Kullanıcıyı banla";
    ban.onclick=async()=>{ban.disabled=true;try{if(d.status==="banned"){await updateDoc(doc(db,"users",uid),{status:d.statusBeforeBan||"approved",bannedAt:null,bannedBy:null,statusBeforeBan:null});await writeAudit("user-unbanned",{targetUid:uid,email:d.email||""});}else{await updateDoc(doc(db,"users",uid),{status:"banned",statusBeforeBan:d.status||"pending",bannedAt:serverTimestamp(),bannedBy:user.uid});await writeAudit("user-banned",{targetUid:uid,email:d.email||""});}await loadAdminPanel()}catch(e){status.textContent="İşlem başarısız: "+e.message;ban.disabled=false}};
    row.append(ban);
   }
   usersRoot.append(row);
  });
 }catch(e){usersRoot.textContent="Üyeler yüklenemedi: "+e.message}
 try{
  const logs=await getDocs(query(collection(db,"auditLogs"),orderBy("createdAt","desc"),limit(100)));
  auditRoot.replaceChildren();
  if(logs.empty)auditRoot.textContent="Henüz işlem kaydı yok.";
  logs.forEach(s=>{const d=s.data(),item=document.createElement("article");item.className="audit-item";const title=document.createElement("strong");title.textContent=d.action||"İşlem";const meta=document.createElement("small");meta.textContent=(d.actorEmail||d.actorUid||"Bilinmeyen")+" · "+date(d.createdAt);const detail=document.createElement("p");detail.textContent=JSON.stringify(d.details||{});item.append(title,meta,detail);auditRoot.append(item)});
 }catch(e){auditRoot.textContent="İşlem günlüğü okunamadı: "+e.message}
}
function renderCategories(){
 const grid=$("categoryGrid"),sel=$("topicCategory");grid.replaceChildren();sel.replaceChildren();
 categories.forEach(([name,desc])=>{const card=document.createElement("article");card.className="category";const h=document.createElement("h3");h.textContent=name;const p=document.createElement("p");p.textContent=desc;card.append(h,p);card.onclick=()=>{const hit=topics.filter(t=>t.category===name);renderTopics(hit)};grid.append(card);const opt=document.createElement("option");opt.value=name;opt.textContent=name;sel.append(opt)});
}
function renderTopics(items=topics){
 const root=$("topicList");root.replaceChildren();items=items.filter(t=>t.hidden!==true||can("hideTopics"));if(!items.length){const p=document.createElement("p");p.className="muted";p.textContent="Bu bölümde henüz konu yok. İlk konuyu sen aç!";root.append(p);return}
 items.forEach(t=>{const card=document.createElement("article");card.className="topic";const content=document.createElement("div"),h=document.createElement("h3"),p=document.createElement("p");h.textContent=t.title;p.textContent=(t.authorName||"Hako üyesi")+" · "+(t.category||"Genel")+" · "+date(t.createdAt);content.append(h,p);const meta=document.createElement("div");meta.className="topic-meta";meta.textContent=(t.replyCount||0)+" yanıt";card.append(content,meta);card.onclick=()=>openThread(t);if(can("hideTopics")){const hideBtn=document.createElement("button");hideBtn.type="button";hideBtn.className="moderate-btn";hideBtn.textContent=t.hidden?"Konuyu geri aç":"Konuyu gizle";hideBtn.onclick=async e=>{e.stopPropagation();try{await updateDoc(doc(db,"forumTopics",t.id),{hidden:!t.hidden,moderatedAt:serverTimestamp(),moderatedBy:user.uid});await writeAudit(t.hidden?"topic-unhidden":"topic-hidden",{topicId:t.id,title:t.title});}catch(err){alert("İşlem başarısız: "+err.message)}};card.append(hideBtn)}root.append(card)});
}
function watchTopics(){if(stopTopics)stopTopics();stopTopics=onSnapshot(query(collection(db,"forumTopics"),orderBy("createdAt","desc"),limit(100)),snap=>{topics=snap.docs.map(d=>({id:d.id,...d.data()}));renderTopics()},err=>{$("topicList").textContent="Forum yüklenemedi: "+err.message})}
async function checkApproval(u){if(!u||!u.emailVerified)return false;if((u.email||"").toLowerCase()===OWNER)return true;const snap=await getDoc(doc(db,"users",u.uid));return snap.exists()&&snap.data().status==="approved"&&snap.data().status!=="banned"}
$("loginOpen").onclick=()=>show("authModal");$("newTopic").onclick=$("newTopicHero").onclick=()=>{if(!user){show("authModal");$("authMessage").textContent="Konu açmak için HakoSupport hesabınla giriş yap.";return}if(!approved){alert("Hesabın açık, ancak forumda yazmak için e-posta doğrulaması ve yönetici onayı gerekiyor.");return}show("topicModal")};
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>hide(b.dataset.close));
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("authMessage").textContent="Giriş yapılıyor…";try{const cred=await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);await cred.user.reload();hide("authModal");if(!await checkApproval(cred.user)){$("authMessage").textContent=cred.user.emailVerified?"Giriş başarılı. Forumda yazma iznin yönetici onayı bekliyor.":"Giriş başarılı. Forumda yazabilmek için önce e-posta adresini doğrulamalısın.";}else{$("authMessage").textContent="";}}catch(err){$("authMessage").textContent=err.message}});
$("logout").onclick=()=>signOut(auth);
$("topicForm").addEventListener("submit",async e=>{e.preventDefault();if(!approved)return;const title=$("topicTitle").value.trim(),body=$("topicBody").value.trim();try{await addDoc(collection(db,"forumTopics"),{title,body,category:$("topicCategory").value,authorUid:user.uid,authorName:user.displayName||user.email.split("@")[0],replyCount:0,pinned:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});$("topicForm").reset();hide("topicModal");$("topicMessage").textContent="Konu yayınlandı."}catch(err){$("topicMessage").textContent="Konu gönderilemedi: "+err.message}});
async function openThread(t){activeTopic=t;$("threadContent").replaceChildren();const h=document.createElement("h2");h.textContent=t.title;const meta=document.createElement("p");meta.className="muted";meta.textContent=t.category+" · "+(t.authorName||"Hako üyesi")+" · "+date(t.createdAt);const body=document.createElement("div");body.className="thread-body";body.innerHTML=safeForumHTML(t.body);$("threadContent").append(h,meta,body);const replies=document.createElement("div");replies.id="threadReplies";replies.textContent="Yanıtlar yükleniyor…";$("threadContent").append(replies);show("threadModal");onSnapshot(query(collection(db,"forumTopics",t.id,"replies"),orderBy("createdAt","asc")),snap=>{replies.replaceChildren();if(snap.empty){replies.textContent="Henüz yanıt yok."}snap.forEach(d=>{const x=d.data();if(x.hidden===true&&!can("hideReplies"))return;const r=document.createElement("article");r.className="reply";const b=document.createElement("b"),p=document.createElement("p"),sm=document.createElement("small");b.textContent=x.authorName||"Üye";p.innerHTML=safeForumHTML(x.body);sm.textContent=date(x.createdAt);r.append(b,p,sm);if(can("hideReplies")){const hb=document.createElement("button");hb.type="button";hb.className="moderate-btn";hb.textContent=x.hidden?"Yanıtı geri aç":"Yanıtı gizle";hb.onclick=async()=>{try{await updateDoc(doc(db,"forumTopics",t.id,"replies",d.id),{hidden:!x.hidden,moderatedAt:serverTimestamp(),moderatedBy:user.uid});await writeAudit(x.hidden?"reply-unhidden":"reply-hidden",{topicId:t.id,replyId:d.id})}catch(e){alert("İşlem başarısız: "+e.message)}};r.append(hb)}
 if(can("deleteReplies")){const del=document.createElement("button");del.type="button";del.className="moderate-btn";del.textContent="Yanıtı sil";del.onclick=async()=>{if(!confirm("Bu yanıt kalıcı olarak silinsin mi?"))return;try{await deleteDoc(doc(db,"forumTopics",t.id,"replies",d.id));await writeAudit("reply-deleted",{topicId:t.id,replyId:d.id})}catch(e){alert("Silinemedi: "+e.message)}};r.append(del)}
 replies.append(r)})});$("replyForm").classList.toggle("hidden",!approved||t.locked===true);$("replyMessage").textContent=t.locked?"Bu konu moderatör tarafından kilitlendi.":approved?"":"Yanıt yazmak için giriş yapıp onaylı olmalısın."}
$("replyForm").addEventListener("submit",async e=>{e.preventDefault();if(!approved||!activeTopic||activeTopic.locked===true)return;const body=$("replyBody").value.trim();try{await addDoc(collection(db,"forumTopics",activeTopic.id,"replies"),{body,authorUid:user.uid,authorName:user.displayName||user.email.split("@")[0],createdAt:serverTimestamp()});$("replyBody").value="";$("replyMessage").textContent="Yanıtın eklendi."}catch(err){$("replyMessage").textContent="Yanıt gönderilemedi: "+err.message}});
onAuthStateChanged(auth,async u=>{user=u;isOwner=!!u&&(u.email||"").toLowerCase()===OWNER&&u.emailVerified;isModerator=false;moderatorPermissions={};try{approved=await checkApproval(u);if(u&&!isOwner){const us=await getDoc(doc(db,"users",u.uid));isModerator=us.exists()&&us.data().status==="approved"&&us.data().isModerator===true;moderatorPermissions=isModerator?us.data().moderatorPermissions||{}:{}}}catch{approved=false}setAuthUI();renderTopics();const guest=$("guestNotice");if(guest)guest.classList.toggle("hidden",!!approved)});
renderCategories();watchTopics();
