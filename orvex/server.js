import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, addDoc, deleteDoc, getDoc, getDocs, query, where, orderBy, limit, onSnapshot, serverTimestamp, writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app=initializeApp(firebaseConfig,"orvex");
const auth=getAuth(app),db=getFirestore(app),google=new GoogleAuthProvider();
const $=id=>document.getElementById(id);
const status=(s,bad=false)=>{const e=$("orvexServerStatus");if(e){e.textContent=s;e.classList.toggle("error",bad)}};
const tagsOf=s=>[...new Set((String(s||"").match(/#[A-Za-z0-9_ğüşöçıİĞÜŞÖÇ]+/g)||[]).map(x=>x.slice(1).toLocaleLowerCase("tr-TR")))].slice(0,20);
let user=null,profile=null,stopFeed=null,stopChats=null,stopMessages=null,activeConversationId=null,filter="all";
const safe=(tag,text)=>{const e=document.createElement(tag);e.className="";e.textContent=text;return e};
function authUI(on){$("orvexLogin")?.classList.toggle("hidden",on);$("orvexLogout")?.classList.toggle("hidden",!on);if(on)$("orvexAuthPanel")?.classList.add("hidden");$("publishPost").disabled=!on||!$("postText").value.trim();$("displayName").disabled=!on;$("postText").disabled=!on;}
function stopFeedOnly(){if(stopFeed){stopFeed();stopFeed=null}}
function stop(){stopFeedOnly();[stopChats,stopMessages].forEach(fn=>{if(fn)fn()});stopChats=stopMessages=null;activeConversationId=null}
async function ensureProfile(u){
 const ref=doc(db,"orvexProfiles",u.uid),snap=await getDoc(ref);
 if(snap.exists())profile=snap.data();
 else {profile={uid:u.uid,displayName:(u.displayName||u.email?.split("@")[0]||"Kullanıcı").slice(0,32),photoURL:u.photoURL||"",bio:"",createdAt:serverTimestamp(),updatedAt:serverTimestamp()};await setDoc(ref,profile)}
 $("profileName").textContent=profile.displayName;$("displayName").value=profile.displayName;$("profileAvatar").textContent=(profile.displayName[0]||"O").toUpperCase();$("composerAvatar").textContent=(profile.displayName[0]||"O").toUpperCase();
}
function renderPosts(rows){
 const root=$("socialFeed");root.replaceChildren();
 if(!rows.length){const e=safe("div","Henüz herkese açık gönderi yok. İlk gerçek paylaşımı sen yap!");e.className="empty-feed";root.append(e);return}
 for(const p of rows){
  const card=document.createElement("article");card.className="social-post";
  const head=document.createElement("div");head.className="post-head";
  const avatar=safe("div",(p.authorName||"O")[0].toUpperCase());avatar.className="avatar";
  const who=document.createElement("div");who.className="post-author";const name=safe("b",p.authorName||"ORVEX üyesi");const date=safe("small",p.createdAt?.toDate?p.createdAt.toDate().toLocaleString("tr-TR"):"Az önce");who.append(name,date);head.append(avatar,who);
  if(user&&p.authorUid!==user.uid){const follow=safe("button","Takip et");follow.className="post-follow";const ref=doc(db,"orvexFollows",user.uid+"_"+p.authorUid);getDoc(ref).then(x=>follow.textContent=x.exists()?"Takiptesin":"＋ Takip et").catch(()=>{});follow.onclick=async()=>{try{const x=await getDoc(ref);if(x.exists())await deleteDoc(ref);else await setDoc(ref,{followerUid:user.uid,followedUid:p.authorUid,createdAt:serverTimestamp()});follow.textContent=x.exists()?"＋ Takip et":"Takiptesin";if(filter==="following")subscribeFollowingFeed()}catch(e){status("Takip işlemi başarısız: "+e.message,true)}};head.append(follow)}
  const body=safe("p",p.text);body.className="post-content";card.append(head,body);
  if(p.hashtags?.length){const row=document.createElement("div");row.className="post-hashtags";p.hashtags.forEach(t=>{const a=safe("a","#"+t);a.className="hashtag-chip";a.href="hashtags.html?tag="+encodeURIComponent(t)});row.append(...p.hashtags.map(t=>{const a=safe("a","#"+t);a.className="hashtag-chip";a.href="hashtags.html?tag="+encodeURIComponent(t);return a}));card.append(row)}
  const actions=document.createElement("div");actions.className="post-actions";
  const like=safe("button","♡ Beğen · …"),likeRef=collection(db,"orvexPosts",p.id,"likes");
  const refreshLikes=async()=>{const all=await getDocs(likeRef);like.textContent=(all.docs.some(d=>d.id===user?.uid)?"♥":"♡")+" Beğen · "+all.size};
  refreshLikes().catch(()=>{like.textContent="♡ Beğen"});
  like.onclick=async()=>{if(!user)return;const ref=doc(db,"orvexPosts",p.id,"likes",user.uid);try{const snap=await getDoc(ref);if(snap.exists())await deleteDoc(ref);else await setDoc(ref,{uid:user.uid,createdAt:serverTimestamp()});await refreshLikes()}catch(e){status("Beğeni kaydedilemedi: "+e.message,true)}};
  const comment=safe("button","Yorumları göster"),commentBox=document.createElement("div");commentBox.className="post-comment-list";commentBox.hidden=true;
  const refreshComments=async()=>{commentBox.replaceChildren();const cs=await getDocs(query(collection(db,"orvexPosts",p.id,"comments"),orderBy("createdAt","asc"),limit(20)));cs.forEach(d=>{const line=document.createElement("p");line.className="post-comment";line.append(safe("b",d.data().authorName||"Üye"),document.createTextNode(" "+d.data().text));commentBox.append(line)});if(!cs.size)commentBox.append(safe("small","Henüz yorum yok."))};
  comment.onclick=async()=>{commentBox.hidden=!commentBox.hidden;if(!commentBox.hidden){try{await refreshComments()}catch(e){status("Yorumlar alınamadı: "+e.message,true)}}};
  const addComment=safe("button","Yorum yaz");addComment.onclick=async()=>{if(!user)return;const value=prompt("Yorumunu yaz (en fazla 300 karakter):");if(!value?.trim())return;try{await addDoc(collection(db,"orvexPosts",p.id,"comments"),{authorUid:user.uid,authorName:profile.displayName,text:value.trim().slice(0,300),createdAt:serverTimestamp()});commentBox.hidden=false;await refreshComments();status("Yorum sunucuya kaydedildi.")}catch(e){status("Yorum gönderilemedi: "+e.message,true)}};
  actions.append(like,comment,addComment);card.append(actions,commentBox);root.append(card);
 }
}
function subscribeFeed(){
 stopFeedOnly();const constraints=[where("visibility","==","public"),orderBy("createdAt","desc"),limit(50)];
 stopFeed=onSnapshot(query(collection(db,"orvexPosts"),...constraints),snap=>{const rows=snap.docs.map(d=>({id:d.id,...d.data()}));renderPosts(rows);status("Canlı sunucu bağlantısı · "+rows.length+" herkese açık gönderi")},e=>status("Akış sunucudan alınamadı: "+e.message,true));
}
function subscribeFollowingFeed(){
 stopFeedOnly();let postStops=[];
 const followQuery=query(collection(db,"orvexFollows"),where("followerUid","==",user.uid));
 const followStop=onSnapshot(followQuery,snap=>{
  postStops.forEach(fn=>fn());postStops=[];
  const ids=snap.docs.map(d=>d.data().followedUid).filter(Boolean).slice(0,30);
  if(!ids.length){renderPosts([]);status("Henüz kimseyi takip etmiyorsun.");return}
  const batches=[];for(let i=0;i<ids.length;i+=10)batches.push(ids.slice(i,i+10));
  const results=new Map();
  const paint=()=>{const rows=[...results.values()].flat().sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));renderPosts(rows.slice(0,50));status("Takip akışı · "+rows.length+" gönderi")};
  batches.forEach((group,index)=>{const q=query(collection(db,"orvexPosts"),where("visibility","==","public"),where("authorUid","in",group),orderBy("createdAt","desc"),limit(50));postStops.push(onSnapshot(q,s=>{results.set(index,s.docs.map(d=>({id:d.id,...d.data()})));paint()},e=>status("Takip akışı alınamadı: "+e.message,true)))});
 },e=>status("Takip listesi alınamadı: "+e.message,true));
 stopFeed=()=>{followStop();postStops.forEach(fn=>fn())};
}

function watchConversations(){
 if(stopChats)stopChats();
 const q=query(collection(db,"orvexConversations"),where("participants","array-contains",user.uid),orderBy("createdAt","desc"),limit(30));
 stopChats=onSnapshot(q,snap=>{
  const root=$("chatContacts");root.replaceChildren();
  if(!snap.size){root.append(safe("p","Henüz sohbet yok."));return}
  snap.forEach(d=>{
   const data=d.data(),other=data.participants.find(x=>x!==user.uid);
   getDoc(doc(db,"orvexProfiles",other)).then(ps=>{
    const name=ps.exists()?ps.data().displayName:"ORVEX üyesi";
    const btn=safe("button",name);btn.className="contact chat-contact";btn.dataset.name=name.toLocaleLowerCase("tr-TR");
    btn.onclick=()=>openConversation(d.id,other,name);root.append(btn);
   }).catch(()=>{});
  });
 },e=>status("Sohbet listesi alınamadı: "+e.message,true));
}
function openConversation(id,otherUid,otherName){
 if(stopMessages)stopMessages();activeConversationId=id;
 $("chatEmpty").classList.add("hidden");$("chatActive").classList.remove("hidden");
 $("chatName").textContent=otherName;$("chatAvatar").textContent=(otherName[0]||"O").toUpperCase();$("chatStatus").textContent="Uçtan uca şifreleme etkin değil · Özel ORVEX sohbeti";
 const q=query(collection(db,"orvexConversations",id,"messages"),orderBy("createdAt","asc"),limit(100));
 stopMessages=onSnapshot(q,snap=>{const root=$("chatMessages");root.replaceChildren();snap.forEach(d=>{const m=d.data(),bubble=safe("div",m.text);bubble.className="bubble "+(m.senderUid===user.uid?"mine":"theirs");const time=safe("small",m.createdAt?.toDate?m.createdAt.toDate().toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"}):"");bubble.append(time);root.append(bubble)});root.scrollTop=root.scrollHeight},e=>status("Mesajlar alınamadı: "+e.message,true));
}
$("newChatBtn").onclick=async()=>{
 if(!user)return;const name=prompt("Sohbet başlatacağın kişinin ORVEX görünen adını yaz:");
 if(!name?.trim())return;
 try{
  const matches=await getDocs(query(collection(db,"orvexProfiles"),where("displayName","==",name.trim()),limit(10)));
  const people=matches.docs.filter(d=>d.id!==user.uid);
  if(!people.length){status("Bu görünen adla kayıtlı kullanıcı bulunamadı.",true);return}
  let target=people[0];
  if(people.length>1){const choice=prompt("Birden fazla hesap bulundu. Kişi numarasını seç:\n"+people.map((d,i)=>(i+1)+". "+d.data().displayName+" · "+d.id.slice(0,6)).join("\n"));const n=Number(choice);if(!Number.isInteger(n)||n<1||n>people.length)return;target=people[n-1]}
  const existing=await getDocs(query(collection(db,"orvexConversations"),where("participants","array-contains",user.uid)));
  const found=existing.docs.find(d=>d.data().participants.includes(target.id));
  const id=found?.id||[user.uid,target.id].sort().join("_");
  if(!found)await setDoc(doc(db,"orvexConversations",id),{participants:[user.uid,target.id],createdBy:user.uid,createdAt:serverTimestamp()});
  openConversation(id,target.id,target.data().displayName);watchConversations();
 }catch(e){status("Sohbet başlatılamadı: "+e.message,true)}
};
$("chatForm").onsubmit=async e=>{
 e.preventDefault();const text=$("chatInput").value.trim();if(!user||!activeConversationId||!text)return;
 try{await addDoc(collection(db,"orvexConversations",activeConversationId,"messages"),{senderUid:user.uid,senderName:profile.displayName,text:text.slice(0,1000),createdAt:serverTimestamp()});$("chatInput").value=""}
 catch(err){status("Mesaj gönderilemedi: "+err.message,true)}
};
$("chatSearch").oninput=()=>{const term=$("chatSearch").value.trim().toLocaleLowerCase("tr-TR");document.querySelectorAll(".chat-contact").forEach(b=>b.hidden=!b.dataset.name.includes(term))};

$("orvexLogin").onclick=()=>{$("orvexAuthPanel").classList.toggle("hidden")};
$("orvexGoogle").onclick=async()=>{try{await signInWithPopup(auth,google)}catch(e){status("Google girişi başarısız: "+e.message,true)}};
$("orvexEmailLogin").onclick=async()=>{try{await signInWithEmailAndPassword(auth,$("orvexEmail").value.trim(),$("orvexPassword").value)}catch(e){status("Giriş başarısız: "+e.message,true)}};
$("orvexRegister").onclick=async()=>{try{const cred=await createUserWithEmailAndPassword(auth,$("orvexEmail").value.trim(),$("orvexPassword").value);await sendEmailVerification(cred.user);await signOut(auth);status("Doğrulama e-postası gönderildi. E-postanı doğrula, sonra giriş yap.")}catch(e){status("Kayıt başarısız: "+e.message,true)}};
$("orvexLogout").onclick=()=>signOut(auth);
$("publishPost").onclick=async()=>{const text=$("postText").value.trim();if(!user||!user.emailVerified){status("Paylaşım için doğrulanmış hesapla giriş yapmalısın.",true);return}if(!text)return;try{const batch=writeBatch(db),postRef=doc(collection(db,"orvexPosts"));batch.set(postRef,{authorUid:user.uid,authorName:profile.displayName,text,hashtags:tagsOf(text),visibility:"public",createdAt:serverTimestamp()});batch.set(doc(db,"orvexRateLimits",user.uid),{uid:user.uid,lastPostAt:serverTimestamp()},{merge:true});await batch.commit();$("postText").value="";$("charCount").textContent="0 / 700";$("publishPost").disabled=true;status("Gönderin ORVEX sunucusunda yayınlandı.")}catch(e){status("Gönderi yayınlanamadı (30 saniyelik paylaşım sınırı olabilir): "+e.message,true)}};
$("postText").addEventListener("input",()=>{$("charCount").textContent=$("postText").value.length+" / 700";$("publishPost").disabled=!user||!user.emailVerified||!$("postText").value.trim()});
$("displayName").addEventListener("change",async()=>{if(!user||!profile)return;const displayName=$("displayName").value.trim().slice(0,32);if(displayName.length<2){$("displayName").value=profile.displayName;return}try{await setDoc(doc(db,"orvexProfiles",user.uid),{...profile,displayName,updatedAt:serverTimestamp()},{merge:true});profile.displayName=displayName;$("profileName").textContent=displayName;status("Profil sunucuya kaydedildi.")}catch(e){status("Profil kaydedilemedi: "+e.message,true)}});
document.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));if(filter==="following")subscribeFollowingFeed();else subscribeFeed()});
$("themeBtn").onclick=()=>document.body.classList.toggle("light");

$("openProfileSettings")?.addEventListener("click",()=>{
 if(!user||!profile){status("Profil ayarları için önce giriş yapmalısın.",true);return}
 $("settingsDisplayName").value=profile.displayName||"";
 $("settingsBio").value=profile.bio||"";
 $("profileSettingsStatus").textContent="";
 $("profileSettingsModal").classList.remove("hidden");
});
$("closeProfileSettings")?.addEventListener("click",()=>$("profileSettingsModal").classList.add("hidden"));
$("profileSettingsModal")?.addEventListener("click",e=>{if(e.target===$("profileSettingsModal"))$("profileSettingsModal").classList.add("hidden")});
$("saveProfileSettings")?.addEventListener("click",async()=>{
 if(!user||!profile)return;
 const displayName=$("settingsDisplayName").value.trim().slice(0,32);
 const bio=$("settingsBio").value.trim().slice(0,160);
 if(displayName.length<2){$("profileSettingsStatus").textContent="Görünen ad en az 2 karakter olmalı.";return}
 const save=$("saveProfileSettings");save.disabled=true;
 try{
  await setDoc(doc(db,"orvexProfiles",user.uid),{...profile,displayName,bio,updatedAt:serverTimestamp()},{merge:true});
  profile={...profile,displayName,bio};
  $("profileName").textContent=displayName;$("displayName").value=displayName;
  $("profileAvatar").textContent=(displayName[0]||"O").toUpperCase();
  $("composerAvatar").textContent=(displayName[0]||"O").toUpperCase();
  $("profileSettingsStatus").textContent="Profil ayarları kaydedildi.";
  status("Profil ayarları sunucuya kaydedildi.");
 }catch(e){$("profileSettingsStatus").textContent="Kaydedilemedi: "+e.message}
 finally{save.disabled=false}
});

onAuthStateChanged(auth,async u=>{
 stop();user=u;profile=null;
 if(!u){authUI(false);status("Sunucuya bağlı ORVEX. Gönderileri görmek ve paylaşmak için giriş yap.");$("socialFeed").replaceChildren();$("chatContacts").replaceChildren();$("chatMessages").replaceChildren();$("chatActive").classList.add("hidden");$("chatEmpty").classList.remove("hidden");return}
 if(!u.emailVerified){authUI(false);status("Bu hesap için e-posta doğrulaması gerekiyor. E-postanı doğrulayıp yeniden giriş yap.",true);await signOut(auth);return}
 try{await ensureProfile(u);authUI(true);subscribeFeed();watchConversations()}catch(e){authUI(false);status("Hesap profili sunucudan alınamadı: "+e.message,true)}
});
