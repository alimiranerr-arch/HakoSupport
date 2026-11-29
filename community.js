import {getApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,updateDoc,collection,addDoc,getDocs,query,orderBy,limit,onSnapshot,where,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const auth=getAuth(getApp()),db=getFirestore(getApp());
const OWNER="alimiranerr@gmail.com";
const RANKS=["Kullanıcı","Yeni Üye","Aktif Üye","Katılımcı","Keşifçi","Gezgin","Araştırmacı","Üretici","İçerik Üreticisi","Fikir Öncüsü","Topluluk Destekçisi","Yardımsever","Rehber","Deneyimli Üye","Kıdemli Üye","Usta Üye","Uzman","Mentor","Elçi","Öncü","Yıldız Üye","Seçkin Üye","Onur Üyesi","Efsane Üye","Kurucu Dostu","Beta Kullanıcısı","Erken Destekçi","Test Uzmanı","Hata Avcısı","Fikir Mimarı","Tasarımcı","Geliştirici","Kod Ustası","Topluluk Mimarı","Kıdemli Rehber","Baş Rehber","Moderatör Adayı","Moderatör","Kıdemli Moderatör","Baş Moderatör","Topluluk Yöneticisi","Yönetici","Baş Yönetici","Elit Üye","Onursal Üye","Efsane","Öncü Ruh","İkon","ORVEX Öncüsü","ORVEX Efsanesi"];
const AVATARS=["025a9fe9e7b4a0f6c9112a5f4d49d633.jpg","040aa989424879495621dc01f937c492.jpg","060a4bdd5ce0a256673ad1047f73075d.jpg","0db658c9ec53463aeefc316df4977a1a.jpg","0e5ad9c21d975f91c2876015cc44871b.jpg","0ebfc466dfbaad371adcf64352b25a48.jpg","1b39634ff5d4edfb9103c903f6c18841.jpg","1ca4d566be6609d423c32337e77c2638.jpg","1e34cb6e84a4feb6f6873af74893289a.jpg","227b9634f0add439fc3719bf916bb8a3.jpg","22aa6d8222765d2cf2def9f42441b637.jpg","23afc7a1b943845eb512ffcaeb3f8e75.jpg","2a36e5f21358afb28c0aed49506a5ac6.jpg","2ae2a76dc88a4447e134003d79123382.jpg","31ef8811af624b3856a864484f7ada3c.jpg","3466387e7197dde691a58f3f530e524a.jpg","3a441da824b0a2a4c18e8471883ca206.jpg","462508f70d8b21644aa0721478894da1.jpg","48dbb5b5db1b7c872094431327abb327.jpg","5d6258ab6d29303376392b31ca5ace52.jpg","60a1993893669a445b6c83d5a1b46e2f.jpg","616cfb48ac41a896c9b1688b94fc5463.jpg","61a75028e9aadbf526b8d6fb512b94db.jpg","68a78d614e2ded0d7e58e2353d78782c.jpg","6b56dad5e2fa0aeace691f66f7a2dcfd.jpg","6ded27fbb3d24edab70bc6f76e37a5fc.jpg","741226e865d4c40c17f791c72f554293.jpg","75aafcdbe59f344461f1f707b1e3f812.jpg","76fa7efeb193435856908355ec8ae166.jpg","7fe1f1434214cbd59528f0d99781b327.jpg","810f62fb116f5a441a7334c536a79c05.jpg","85102120837e27dce74343d59ff2d6d3.jpg","858ef2977b9f5c9f26eea33560b70358.jpg","8ee377c7fe730aa8d954e2ca24e79f55.jpg","92509a794ef2f852b0b512aa69bc28ec.jpg","a0727f73982fe748cd49651090d3849f.jpg","a5d9434de7f41dc00f6adeaf2ef50586.jpg","ab2e12d2d6a6719836c83873997aaeac.jpg","b335ecd186e7a7e8913c41418ce9c9c0.jpg","b3866cfdc85d801f3327581b9c6263cf.jpg","b3e536198577745ff60e75332dd4c03c.jpg","b6e582949b991b8687309ff5b9a288d7.jpg","b95b6b00f1d2cdbe6377b25718807ca5.jpg","bd6494923ce87c1dea50176ffbbc1675.jpg","c72ac4a57f5267b8a88d74f2563f228b.jpg","d582fbddf4375b90179abab9de6db511.jpg","d6fc4b14181a20fc182df4340bb89689.jpg","db9500b773fd6c393ba6133fe1c841be.jpg","e2b9680ebaab3833fb4abdd7a3eb7728.jpg","e5a11b3255ea34a30f54060efb3a4c16.jpg","e74aabe85338995ae5476b4a5dc3af89.jpg","ee2ffefaeaef39ced8a00beb90f88d7e.jpg","ee4db985d9e80e86cdb968959741b065.jpg","f34b0b2b039055ea6596c159bf0adc78.jpg","f6968c7d591cd171be1df29b151c0763.jpg","fd36d0885fa24cb9b027c41e8717408b.jpg"];
const AVATAR_BASE="https://raw.githubusercontent.com/alimiranerr-arch/MalzemeSevkiyatDeposuHAKO/main/kullan%C4%B1c%C4%B1lar%20i%C3%A7in%20profiller/";
const GENERIC_AVATAR="https://raw.githubusercontent.com/alimiranerr-arch/MalzemeSevkiyatDeposuHAKO/main/e6807b2cccdca8743231481b3d6f28ff.jpg";
const canReview=()=>isAdmin||(userRecord?.isModerator===true&&userRecord?.moderatorPermissions?.reviewReports===true);
const canChat=()=>isAdmin||(userRecord?.isModerator===true&&userRecord?.moderatorPermissions?.adminChat===true);
const canAccessPanel=()=>canReview()||canChat();
let current=null,userRecord=null,profile=null,isAdmin=false,noticeStop=null,noticeCache=new Set(),profileModal=null,adminModal=null;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const avatarUrl=name=>AVATAR_BASE+encodeURIComponent(name);
const displayName=()=>profile?.displayName||current?.displayName||current?.email?.split("@")[0]||"ORVEX üyesi";
const isApproved=()=>!!current&&!!current.emailVerified&&(isAdmin||userRecord?.status==="approved");
function addStyles(){
 if($("communityStyles"))return;
 const style=document.createElement("style");style.id="communityStyles";style.textContent=".community-wrap{position:relative;display:flex;align-items:center;gap:8px}.community-btn{border:1px solid #ffffff38;background:#ffffff12;color:#fff;border-radius:11px;padding:10px 13px;font-weight:850;cursor:pointer}.community-panel{position:absolute;right:0;top:52px;z-index:60;width:min(390px,calc(100vw - 24px));max-height:78vh;overflow:auto;background:#fff;color:#182441;border:1px solid #dce4f1;border-radius:18px;padding:16px;box-shadow:0 22px 70px #06142d55}.community-head{display:flex;gap:12px;align-items:center}.community-avatar{width:58px;height:58px;object-fit:cover;border-radius:16px;background:#edf1f8;border:1px solid #dce4ee}.community-rank{display:inline-block;margin:5px 4px 0 0;padding:4px 8px;border-radius:20px;background:#edf2ff;color:#34518a;font-size:10px;font-weight:900}.community-title{background:#fff4d7;color:#825700}.community-muted{color:#78869f;font-size:12px;line-height:1.5}.community-action{width:100%;border:0;border-radius:10px;padding:11px 13px;margin-top:9px;background:#203b70;color:#fff;font-weight:850;cursor:pointer}.community-action.secondary{background:#edf2fb;color:#29436f}.community-notice{border:1px solid #e3e9f2;border-radius:12px;padding:11px;margin:8px 0;background:#fbfcff}.community-notice.unread{border-color:#e7b84d;background:#fff9e9}.community-notice strong{display:block;font-size:13px}.community-notice p{margin:5px 0;font-size:12px;white-space:pre-wrap}.community-modal{position:fixed;inset:0;z-index:90;background:#07152ccc;backdrop-filter:blur(8px);display:grid;place-items:center;padding:16px}.community-dialog{position:relative;background:#fff;color:#182441;width:min(760px,100%);max-height:90vh;overflow:auto;border-radius:22px;padding:24px;box-shadow:0 30px 90px #0006}.community-dialog h2{margin:0 0 14px}.community-dialog label{display:block;margin:12px 0;font-size:12px;font-weight:800}.community-dialog input,.community-dialog textarea,.community-dialog select{display:block;width:100%;margin-top:7px;border:1px solid #dce3ee;border-radius:10px;padding:11px;font:inherit}.community-dialog textarea{min-height:90px}.community-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.community-avatar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px;max-height:220px;overflow:auto;padding:8px;border:1px solid #e5eaf2;border-radius:12px}.community-avatar-option{border:2px solid transparent;padding:2px;border-radius:12px;background:#f3f6fb;cursor:pointer}.community-avatar-option.selected{border-color:#315da4}.community-avatar-option img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px}.community-admin-user,.community-case{border:1px solid #e4eaf3;border-radius:13px;padding:13px;margin:10px 0}.community-case{border-left:4px solid #d99c25;background:linear-gradient(110deg,#fff9e9,#fff)}.community-case p{white-space:pre-wrap;font-size:12px;color:#5d6c86}.community-warn{background:linear-gradient(110deg,#7b1d2a,#c0394d)!important;color:#fff!important}.community-toast{position:fixed;right:18px;bottom:18px;z-index:100;background:#182b50;color:white;padding:14px 18px;border-radius:14px;box-shadow:0 12px 38px #0004;max-width:min(360px,calc(100vw - 36px));font-size:13px}.community-badge{display:inline-grid;place-items:center;min-width:19px;height:19px;padding:0 5px;margin-left:5px;border-radius:20px;background:#e34c55;color:#fff;font-size:10px}@media(max-width:600px){.community-grid{grid-template-columns:1fr}.community-avatar-grid{grid-template-columns:repeat(5,minmax(0,1fr))}.community-dialog{padding:18px}.community-panel{right:-8px}}";document.head.append(style);
}
function ensureShell(){
 addStyles();
 const top=document.querySelector(".forum-top");if(!top||$("communityWrap"))return;
 const wrap=document.createElement("div");wrap.id="communityWrap";wrap.className="community-wrap";
 wrap.innerHTML='<button id="communityHubBtn" class="community-btn" type="button">Profil <span id="communityUnread" class="community-badge" hidden>0</span></button><section id="communityPanel" class="community-panel" hidden><div id="communitySummary"></div><button id="communityEditBtn" class="community-action secondary" type="button">Profili düzenle</button><button id="communityAdminBtn" class="community-action" type="button" hidden>Topluluk yönetimi</button><h3 style="font-size:14px;margin:18px 0 8px">Bildirimler</h3><div id="communityNotices"><p class="community-muted">Bildirimlerin yükleniyor…</p></div></section>';
 top.append(wrap);
 $("communityHubBtn").onclick=()=>{$("communityPanel").hidden=!$("communityPanel").hidden};
 $("communityEditBtn").onclick=openProfileEditor;
 $("communityAdminBtn").onclick=openAdmin;
 document.addEventListener("click",e=>{if(!wrap.contains(e.target))$("communityPanel").hidden=true});
}
function defaultAvatar(uid){let hash=0;for(const c of uid)hash=(hash*31+c.charCodeAt(0))>>>0;return AVATARS[hash%AVATARS.length]}
async async function ensureProfile(u){
 const ref=doc(db,"publicProfiles",u.uid),snap=await getDoc(ref);
 if(!snap.exists()){
  const avatar=GENERIC_AVATAR;
  await setDoc(ref,{uid:u.uid,displayName:u.displayName||u.email?.split("@")[0]||"ORVEX üyesi",description:"",title:"",rank:"Kullanıcı",avatarUrl:avatar,avatarData:"",avatarFingerprint:"asset:generic",isModerator:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  const created=await getDoc(ref);profile=created.data();
 }else profile=snap.data();
 if(profile.rank==null)profile.rank="Kullanıcı";
 if(userRecord?.isModerator!==true&&profile.avatarData===""){profile.avatarUrl=GENERIC_AVATAR;profile.avatarFingerprint="asset:generic";await updateDoc(ref,{avatarUrl:GENERIC_AVATAR,avatarFingerprint:"asset:generic",updatedAt:serverTimestamp()}).catch(()=>{});}
}
function renderSummary(){
 const root=$("communitySummary");if(!root||!profile)return;
 const avatar=profile.avatarData||profile.avatarUrl||"";
 root.innerHTML='<div class="community-head"><img class="community-avatar" src="'+esc(avatar)+'" alt="Profil fotoğrafı"><div><strong>'+esc(profile.displayName||displayName())+'</strong><div><span class="community-rank">'+esc(profile.rank||"Kullanıcı")+'</span>'+(profile.title?'<span class="community-rank community-title">'+esc(profile.title)+'</span>':"")+'</div><div class="community-muted">'+esc(current.email||"")+'</div></div></div><p class="community-muted">'+esc(profile.description||"Henüz profil açıklaması eklenmemiş.")+'</p>';
}
function fingerprint(dataUrl){
 const raw=atob(dataUrl.split(",")[1]||"");let bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return crypto.subtle.digest("SHA-256",bytes).then(buf=>Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join(""));
}
function openProfileEditor(){
 if(!isApproved())return;
 if(profileModal){profileModal.remove();profileModal=null}
 profileModal=document.createElement("div");profileModal.className="community-modal";profileModal.innerHTML='<section class="community-dialog"><button id="communityProfileClose" type="button" style="float:right">✕</button><span class="eyebrow">DİJİTAL KİMLİĞİN</span><h2>Profilini düzenle</h2><label>Görünen ad<input id="communityDisplayName" maxlength="40"></label><label>Profil açıklaması<textarea id="communityDescription" maxlength="240"></textarea></label><label>Profil fotoğrafı yükle (JPG/PNG/WebP, en fazla 5 MB)<input id="communityAvatarFile" type="file" accept="image/png,image/jpeg,image/webp"></label><p class="community-muted">İstersen aşağıdaki hazır profil görsellerinden birini seçebilirsin.</p><div id="communityAvatarGrid" class="community-avatar-grid"></div><p id="communityProfileMsg" class="community-muted"></p><button id="communityProfileSave" class="community-action">Profili kaydet</button></section>';
 document.body.append(profileModal);
 $("communityDisplayName").value=profile.displayName||displayName();$("communityDescription").value=profile.description||"";
 let selected=userRecord?.isModerator===true?(AVATARS.find(n=>profile.avatarUrl===avatarUrl(n))||AVATARS[0]):null,uploadedData=profile.avatarData||"";
 const grid=$("communityAvatarGrid");
 if(!userRecord?.isModerator){grid.hidden=true;grid.innerHTML="<p class=\"community-muted\">Bu özel görsel galerisi yalnızca moderatör hesaplarına açıktır.</p>";} else AVATARS.forEach(name=>{const b=document.createElement("button");b.type="button";b.className="community-avatar-option"+(name===selected&&!uploadedData?" selected":"");const img=document.createElement("img");img.src=avatarUrl(name);img.alt="Hazır profil görseli";b.append(img);b.onclick=()=>{selected=name;uploadedData="";grid.querySelectorAll("button").forEach(x=>x.classList.remove("selected"));b.classList.add("selected")};grid.append(b)});
 $("communityAvatarFile").onchange=async e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>5*1024*1024||!["image/png","image/jpeg","image/webp"].includes(file.type)){$("communityProfileMsg").textContent="JPG, PNG veya WebP ve en fazla 5 MB dosya seç.";return}try{const image=new Image();const objectUrl=URL.createObjectURL(file);image.src=objectUrl;await image.decode();const canvas=document.createElement("canvas"),scale=Math.min(1,512/Math.max(image.width,image.height));canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);uploadedData=canvas.toDataURL("image/jpeg",.78);URL.revokeObjectURL(objectUrl);if(uploadedData.length>240000)throw Error("Fotoğraf sıkıştırıldıktan sonra bile çok büyük. Daha küçük bir görsel seç.");grid.querySelectorAll("button").forEach(x=>x.classList.remove("selected"));$("communityProfileMsg").textContent="Fotoğraf hazır. Kaydedince profilinde görünecek."}catch(err){$("communityProfileMsg").textContent="Fotoğraf hazırlanamadı: "+err.message}};
 $("communityProfileClose").onclick=()=>profileModal.remove();
 $("communityProfileSave").onclick=async()=>{const btn=$("communityProfileSave"),name=$("communityDisplayName").value.trim(),description=$("communityDescription").value.trim();if(name.length<2){$("communityProfileMsg").textContent="Görünen ad en az 2 karakter olmalı.";return}btn.disabled=true;try{let avatarFingerprint=uploadedData?await fingerprint(uploadedData):(userRecord?.isModerator===true?"asset:"+selected:"asset:generic");await updateDoc(doc(db,"publicProfiles",current.uid),{displayName:name,description,avatarUrl:uploadedData?"":(userRecord?.isModerator===true?avatarUrl(selected):GENERIC_AVATAR),avatarData:uploadedData,avatarFingerprint,updatedAt:serverTimestamp()});profile=(await getDoc(doc(db,"publicProfiles",current.uid))).data();renderSummary();$("communityProfileMsg").textContent="Profilin kaydedildi." ;profileModal.remove()}catch(err){$("communityProfileMsg").textContent="Kaydedilemedi: "+err.message}finally{btn.disabled=false}};
}
function startNotifications(uid){
 if(noticeStop)noticeStop();
 const q=query(collection(db,"users",uid,"notifications"),orderBy("createdAt","desc"),limit(20));
 noticeStop=onSnapshot(q,snap=>{
  const root=$("communityNotices");if(!root)return;root.replaceChildren();let unread=0;
  snap.forEach(d=>{const x=d.data();if(!x.read)unread++;const item=document.createElement("article");item.className="community-notice"+(!x.read?" unread":"");const title=document.createElement("strong");title.textContent=x.title||"ORVEX bildirimi";const msg=document.createElement("p");msg.textContent=x.message||"";const meta=document.createElement("small");meta.className="community-muted";meta.textContent=x.createdAt?.toDate?.().toLocaleString("tr-TR")||"Yeni";item.append(title,msg,meta);if(!x.read){item.style.cursor="pointer";item.onclick=async()=>{try{const readAt=serverTimestamp();await updateDoc(doc(db,"users",uid,"notifications",d.id),{read:true,readAt});if(x.type==="warning")await updateDoc(doc(db,"warningRecords",d.id),{readAt});}catch(e){console.warn(e)}};}root.append(item)});
  if(!snap.size)root.innerHTML='<p class="community-muted">Henüz bildirimin yok.</p>';
  $("communityUnread").hidden=unread===0;$("communityUnread").textContent=String(unread);
  const latest=snap.docs.find(d=>!d.data().read);if(latest&&!noticeCache.has(latest.id)){noticeCache.add(latest.id);const x=latest.data();showToast(x.title||"Yeni bildirim",x.message||"Hesabına yeni bildirim geldi.");}
 },err=>{const root=$("communityNotices");if(root)root.textContent="Bildirimler yüklenemedi: "+err.message});
}
function showToast(title,message){
 let toast=$("communityToast");if(!toast){toast=document.createElement("div");toast.id="communityToast";toast.className="community-toast";document.body.append(toast)}
 toast.textContent=title+" · "+message;toast.hidden=false;toast.onclick=()=>{toast.hidden=true};
}
function closeToast(){const t=$("communityToast");if(t)t.hidden=true}
function openAdmin(){
 if(!canAccessPanel())return;
 if(adminModal){adminModal.remove();adminModal=null}
 adminModal=document.createElement("div");adminModal.className="community-modal";adminModal.innerHTML='<section class="community-dialog"><button id="communityAdminClose" type="button" style="float:right">✕</button><span class="eyebrow">ORVEX COMMUNITY CONTROL</span><h2>Topluluk yönetimi</h2><div id="communityMembersSection" class="community-grid"><div><h3>Üyeler ve rütbeler</h3><div id="communityAdminUsers">Yükleniyor…</div></div></div><section id="communityReviewSection"><h3>Ban şüphelileri / inceleme kuyruğu</h3><div class="community-grid"><div><p class="community-muted">Fotoğraf benzerliği yalnızca inceleme işaretidir; otomatik ban uygulanmaz.</p><div id="communityBanCases">Yükleniyor…</div></div></div></section><section id="communityChatSection"><div class="community-grid"><div><h3>Yönetici – moderatör özel sohbeti</h3><p class="community-muted">Yalnızca yönetici ve admin tarafından özel sohbet izni verilen moderatörler erişebilir.</p><div id="communityAdminChat" class="community-notice">Yükleniyor…</div><form id="communityAdminChatForm"><textarea id="communityAdminChatInput" maxlength="2000" placeholder="Yöneticiye / moderatör ekibine mesaj yaz…" required></textarea><button class="community-action">Mesajı gönder</button></form></div></div></section>';
 document.body.append(adminModal);$("communityAdminClose").onclick=()=>adminModal.remove();
 if(isAdmin){loadAdminUsers();$("communityMembersSection").hidden=false;}else $("communityMembersSection").hidden=true;const chatAllowed=isAdmin||userRecord?.moderatorPermissions?.adminChat===true;$("communityAdminChat")?.closest("div")?.classList.toggle("hidden",!chatAllowed);$("communityAdminChatForm")?.classList.toggle("hidden",!chatAllowed);$("communityReviewSection").hidden=!canReview();$("communityChatSection").hidden=!canChat();if(canReview()){watchBanCases();syncDuplicateCases();scanExpiredWarnings()}if(canChat())startAdminChat();
}
async function loadAdminUsers(){
 const root=$("communityAdminUsers");root.textContent="Üyeler yükleniyor…";
 try{
  const users=await getDocs(query(collection(db,"users"),limit(200)));root.replaceChildren();
  for(const u of users.docs){
   const uid=u.id,data=u.data(),pSnap=await getDoc(doc(db,"publicProfiles",uid)),p=pSnap.exists()?pSnap.data():{};
   const card=document.createElement("article");card.className="community-admin-user";
   const h=document.createElement("strong");h.textContent=(p.displayName||data.email||uid)+" · "+(data.email||"");const meta=document.createElement("p");meta.className="community-muted";meta.textContent="Durum: "+(data.status||"bilinmiyor")+" · Rütbe: "+(p.rank||"Kullanıcı");
   const rank=document.createElement("select");RANKS.forEach(r=>{const o=document.createElement("option");o.value=r;o.textContent=r;rank.append(o)});rank.value=RANKS.includes(p.rank)?p.rank:"Kullanıcı";
   const title=document.createElement("input");title.maxLength=50;title.placeholder="Ünvan (boş bırakılabilir)";title.value=p.title||"";
   const save=document.createElement("button");save.className="community-action";save.textContent="Rütbe ve ünvanı kaydet";
   save.onclick=async()=>{save.disabled=true;try{await setDoc(doc(db,"publicProfiles",uid),{uid,displayName:p.displayName||data.email?.split("@")[0]||"Üye",description:p.description||"",avatarUrl:p.avatarUrl||GENERIC_AVATAR,avatarData:p.avatarData||"",avatarFingerprint:p.avatarFingerprint||"asset:generic",rank:rank.value,title:title.value.trim(),updatedAt:serverTimestamp()},{merge:true});meta.textContent="Kaydedildi · "+rank.value+(title.value.trim()?" · "+title.value.trim():"")}catch(e){meta.textContent="Kaydedilemedi: "+e.message}finally{save.disabled=false}};
   const review=document.createElement("button");review.className="community-action secondary";review.textContent="Ban incelemesine al";
   review.onclick=async()=>{const reason=prompt("İnceleme nedeni (kanıt ve bağlam yaz; tek başına fotoğraf benzerliği ban sebebi değildir):","Şüpheli hesap davranışı incelenecek.");if(!reason?.trim())return;try{await addDoc(collection(db,"banReviewCases"),{uid,email:data.email||"",displayName:p.displayName||"",reason:reason.trim(),source:"manual",status:"open",createdAt:serverTimestamp(),createdBy:current.uid});meta.textContent="İnceleme kuyruğuna eklendi."}catch(e){meta.textContent="Eklenemedi: "+e.message}};
   card.append(h,meta,rank,title,save,review);root.append(card);
  }
 }catch(e){root.textContent="Üyeler yüklenemedi: "+e.message}
}
let caseStop=null;
function watchBanCases(){
 if(caseStop)caseStop();
 const root=$("communityBanCases");const q=query(collection(db,"banReviewCases"),orderBy("createdAt","desc"),limit(100));
 caseStop=onSnapshot(q,snap=>{root.replaceChildren();if(snap.empty){root.textContent="İnceleme kuyruğu boş.";return}
 snap.forEach(d=>{const x=d.data(),card=document.createElement("article");card.className="community-case";const h=document.createElement("strong");h.textContent=(x.displayName||x.email||x.uid)+" · "+(x.status||"open")+((x.warningSentAt||x.warningSent)?" · BU ŞAHIS UYARILDI":"");const p=document.createElement("p");p.textContent=(x.reason||"İnceleme gerekçesi belirtilmemiş.")+(x.source==="duplicate-avatar"?"\nAynı profil görseli başka hesapta da kullanılıyor.":"");const warnText=document.createElement("textarea");warnText.placeholder="Kullanıcıya gönderilecek uyarı mesajı";warnText.value="Topluluk kurallarına uygun davranman konusunda dikkatini çekmek istiyoruz. Hesabınla ilgili bir durum incelendi. Tekrarı halinde erişim kısıtlaması uygulanabilir.";const row=document.createElement("div");row.className="community-grid";const warn=document.createElement("button");warn.className="community-action community-warn";warn.textContent="⚠ UYARI GÖNDER";warn.onclick=async()=>{const message=warnText.value.trim();if(!message){alert("Uyarı mesajını yaz.");return}warn.disabled=true;try{const notice=await addDoc(collection(db,"users",x.uid,"notifications"),{title:"Topluluk uyarısı",message,type:"warning",read:false,createdAt:serverTimestamp(),senderUid:current.uid,caseId:d.id});await setDoc(doc(db,"warningRecords",notice.id),{uid:x.uid,email:x.email||"",displayName:x.displayName||"",notificationId:notice.id,caseId:d.id,title:"Topluluk uyarısı",message,readAt:null,createdAt:serverTimestamp(),createdBy:current.uid,escalatedAt:null});await updateDoc(doc(db,"banReviewCases",d.id),{warningSentAt:serverTimestamp(),warningSentBy:current.uid,warningStatus:"sent"});alert("Uyarı kullanıcının bildirim merkezine gönderildi.")}catch(e){alert("Uyarı gönderilemedi: "+e.message)}finally{warn.disabled=false}};
   const close=document.createElement("button");close.className="community-action secondary";close.textContent="İncelemeyi kapat";close.onclick=async()=>{if(!confirm("Bu inceleme kapatılsın mı?"))return;try{await updateDoc(doc(db,"banReviewCases",d.id),{status:"closed",closedAt:serverTimestamp(),closedBy:current.uid})}catch(e){alert("Kapatılamadı: "+e.message)}};
   row.append(warn,close);card.append(h,p,warnText,row);root.append(card)});
 },err=>{root.textContent="İnceleme kuyruğu yüklenemedi: "+err.message});
}

async function scanExpiredWarnings(){
 if(!canReview())return;
 try{
  const snap=await getDocs(query(collection(db,"warningRecords"),limit(500)));
  const now=Date.now(),week=7*24*60*60*1000;
  for(const s of snap.docs){
   const w=s.data(),readAt=w.readAt?.toDate?.();
   if(!readAt||w.escalatedAt||now-readAt.getTime()<week)continue;
   const caseRef=doc(db,"banReviewCases","warning_"+s.id);
   const existing=await getDoc(caseRef);
   if(!existing.exists())await setDoc(caseRef,{uid:w.uid,displayName:w.displayName||"",reason:"Kullanıcıya gönderilen uyarı okunmuş ancak okunduğu tarihten itibaren 7 gün geçmesine rağmen değerlendirme süreci tamamlanmamış. Otomatik ban uygulanmadı; inceleme gerekli.",source:"warning-expired",warningSent:true,warningReadAt:w.readAt,status:"open",createdAt:serverTimestamp(),createdBy:w.createdBy});
   await updateDoc(doc(db,"warningRecords",s.id),{escalatedAt:serverTimestamp()});
  }
 }catch(e){console.warn("Okunmuş uyarıların 7 günlük kontrolü yapılamadı:",e)}
}
let adminChatStop=null;
function startAdminChat(){
 if(!(isAdmin||userRecord?.moderatorPermissions?.adminChat===true))return;
 const root=$("communityAdminChat");if(!root)return;
 if(adminChatStop)adminChatStop();
 adminChatStop=onSnapshot(query(collection(db,"moderatorAdminChat"),orderBy("createdAt","desc"),limit(60)),snap=>{
  root.replaceChildren();
  if(snap.empty){root.textContent="Henüz mesaj yok.";return}
  [...snap.docs].reverse().forEach(s=>{const d=s.data(),item=document.createElement("article");item.className="community-notice";const h=document.createElement("strong");h.textContent=(d.senderEmail||"Ekip üyesi")+(d.senderUid===current.uid?" · Sen":"");const p=document.createElement("p");p.textContent=d.text||"";const time=document.createElement("small");time.className="community-muted";time.textContent=d.createdAt?.toDate?.().toLocaleString("tr-TR")||"Az önce";item.append(h,p,time);root.append(item)});
 },err=>root.textContent="Sohbet yüklenemedi: "+err.message);
 const form=$("communityAdminChatForm");if(form&&!form.dataset.bound){form.dataset.bound="1";form.addEventListener("submit",async e=>{e.preventDefault();const input=$("communityAdminChatInput"),value=input.value.trim();if(!value)return;try{await addDoc(collection(db,"moderatorAdminChat"),{text:value,senderUid:current.uid,senderEmail:current.email||"",createdAt:serverTimestamp()});input.value=""}catch(err){alert("Mesaj gönderilemedi: "+err.message)}})}
}

async function syncDuplicateCases(){
 if(!isAdmin)return;
 try{
  const [profiles,cases]=await Promise.all([getDocs(query(collection(db,"publicProfiles"),limit(500))),getDocs(query(collection(db,"banReviewCases"),where("status","==","open"),limit(500)))]);
  const existing=new Set(cases.docs.map(d=>d.data().uid));const groups=new Map();
  profiles.forEach(d=>{const p=d.data(),fp=p.avatarFingerprint;if(!fp)return;if(!groups.has(fp))groups.set(fp,[]);groups.get(fp).push({uid:d.id,name:p.displayName||"Üye"})});
  for(const [fp,items] of groups){if(items.length<2)continue;for(const item of items){if(existing.has(item.uid))continue;await addDoc(collection(db,"banReviewCases"),{uid:item.uid,displayName:item.name,reason:"Aynı profil görseli birden fazla hesapta tespit edildi. Lütfen hesapları ve kullanım bağlamını inceleyin.",source:"duplicate-avatar",fingerprint:fp,status:"open",createdAt:serverTimestamp(),createdBy:current.uid});existing.add(item.uid)}}
 }catch(e){console.warn("Tekrarlanan avatar taraması tamamlanamadı:",e)}
}
onAuthStateChanged(auth,async u=>{
 current=u;userRecord=null;profile=null;isAdmin=!!u&&(u.email||"").toLowerCase()===OWNER&&u.emailVerified===true;
 if(noticeStop){noticeStop();noticeStop=null}if(caseStop){caseStop();caseStop=null}
 if(!u){$("communityWrap")?.remove();if(adminChatStop)adminChatStop();return}
 try{
  if(!isAdmin){const userSnap=await getDoc(doc(db,"users",u.uid));userRecord=userSnap.exists()?userSnap.data():null}
  if(!isApproved()){ $("communityWrap")?.remove();return}
  await ensureProfile(u);ensureShell();renderSummary();$("communityAdminBtn").hidden=!canAccessPanel();$("communityAdminBtn").textContent=isAdmin?"Topluluk yönetimi":"Moderasyon incelemeleri";startNotifications(u.uid);
 }catch(e){console.error("Topluluk profili başlatılamadı:",e)}
});
