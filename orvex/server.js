import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, addDoc, deleteDoc, getDoc, getDocs, query, where, orderBy, limit, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app=initializeApp(firebaseConfig,"orvex");
const auth=getAuth(app),db=getFirestore(app),google=new GoogleAuthProvider();
const $=id=>document.getElementById(id);
const status=(s,bad=false)=>{const e=$("orvexServerStatus");if(e){e.textContent=s;e.classList.toggle("error",bad)}};
const tagsOf=s=>[...new Set((String(s||"").match(/#[A-Za-z0-9_ğüşöçıİĞÜŞÖÇ]+/g)||[]).map(x=>x.slice(1).toLocaleLowerCase("tr-TR")))].slice(0,20);
let user=null,profile=null,stopFeed=null,filter="all";
const safe=(tag,text)=>{const e=document.createElement(tag);e.className="";e.textContent=text;return e};
function authUI(on){$("orvexLogin")?.classList.toggle("hidden",on);$("orvexLogout")?.classList.toggle("hidden",!on);$("publishPost").disabled=!on||!$("postText").value.trim();$("orvexAccountLabel").textContent=on?(profile?.displayName||user.email||"Hesabım"):"Giriş yap";$("displayName").disabled=!on;$("postText").disabled=!on;}
function stop(){if(stopFeed){stopFeed();stopFeed=null}}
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
  const body=safe("p",p.text);body.className="post-content";card.append(head,body);
  if(p.hashtags?.length){const row=document.createElement("div");row.className="post-hashtags";p.hashtags.forEach(t=>{const a=safe("a","#"+t);a.className="hashtag-chip";a.href="hashtags.html?tag="+encodeURIComponent(t)});row.append(...p.hashtags.map(t=>{const a=safe("a","#"+t);a.className="hashtag-chip";a.href="hashtags.html?tag="+encodeURIComponent(t);return a}));card.append(row)}
  const actions=document.createElement("div");actions.className="post-actions";
  const like=safe("button","♡ Beğen · …");const likeRef=collection(db,"orvexPosts",p.id,"likes");
  getDocs(likeRef).then(snap=>{like.textContent=(snap.docs.some(d=>d.id===user?.uid)?"♥":"♡")+" Beğen · "+snap.size}).catch(()=>{like.textContent="♡ Beğen"});
  like.onclick=async()=>{if(!user)return;const ref=doc(db,"orvexPosts",p.id,"likes",user.uid);try{const snap=await getDoc(ref);if(snap.exists())await deleteDoc(ref);else await setDoc(ref,{uid:user.uid,createdAt:serverTimestamp()});const all=await getDocs(likeRef);like.textContent=(all.docs.some(d=>d.id===user.uid)?"♥":"♡")+" Beğen · "+all.size}catch(e){status("Beğeni kaydedilemedi: "+e.message,true)}};
  const comment=safe("button","Yorumlar");const commentBox=document.createElement("div");commentBox.className="post-comment-list";
  comment.onclick=async()=>{commentBox.replaceChildren();try{const cs=await getDocs(query(collection(db,"orvexPosts",p.id,"comments"),orderBy("createdAt","asc"),limit(20)));cs.forEach(d=>{const line=document.createElement("p");line.className="post-comment";const strong=safe("b",d.data().authorName||"Üye");line.append(strong,document.createTextNode(" "+d.data().text));commentBox.append(line)});if(!cs.size){const empty=safe("small","Henüz yorum yok.");commentBox.append(empty)}}catch(e){status("Yorumlar alınamadı: "+e.message,true)}};
  commentBox.hidden=true;comment.onclick=async()=>{commentBox.hidden=!commentBox.hidden;if(!commentBox.hidden){commentBox.replaceChildren();try{const cs=await getDocs(query(collection(db,"orvexPosts",p.id,"comments"),orderBy("createdAt","asc"),limit(20)));cs.forEach(d=>{const line=document.createElement("p");line.className="post-comment";line.append(safe("b",d.data().authorName||"Üye"),document.createTextNode(" "+d.data().text));commentBox.append(line)});if(!cs.size)commentBox.append(safe("small","Henüz yorum yok."))}catch(e){status("Yorumlar alınamadı: "+e.message,true)}}};
  const addComment=safe("button","Yorum yaz");addComment.onclick=async()=>{if(!user)return;const value=prompt("Yorumunu yaz (en fazla 300 karakter):");if(!value?.trim())return;try{await addDoc(collection(db,"orvexPosts",p.id,"comments"),{authorUid:user.uid,authorName:profile.displayName,text:value.trim().slice(0,300),createdAt:serverTimestamp()});status("Yorum sunucuya kaydedildi.");if(!commentBox.hidden)comment.onclick()}catch(e){status("Yorum gönderilemedi: "+e.message,true)}};
  actions.append(like,comment,addComment);card.append(actions,commentBox);root.append(card);
 }
}
function subscribeFeed(){
 stop();const constraints=[where("visibility","==","public"),orderBy("createdAt","desc"),limit(50)];
 stopFeed=onSnapshot(query(collection(db,"orvexPosts"),...constraints),snap=>{const rows=snap.docs.map(d=>({id:d.id,...d.data()}));renderPosts(filter==="following"?[]:rows);status("Canlı sunucu bağlantısı · "+rows.length+" herkese açık gönderi")},e=>status("Akış sunucudan alınamadı: "+e.message,true));
}
$("orvexLogin").onclick=()=>{$("orvexAuthPanel").classList.toggle("hidden")};
$("orvexGoogle").onclick=async()=>{try{await signInWithPopup(auth,google)}catch(e){status("Google girişi başarısız: "+e.message,true)}};
$("orvexEmailLogin").onclick=async()=>{try{await signInWithEmailAndPassword(auth,$("orvexEmail").value.trim(),$("orvexPassword").value)}catch(e){status("Giriş başarısız: "+e.message,true)}};
$("orvexRegister").onclick=async()=>{try{const cred=await createUserWithEmailAndPassword(auth,$("orvexEmail").value.trim(),$("orvexPassword").value);await sendEmailVerification(cred.user);await signOut(auth);status("Doğrulama e-postası gönderildi. E-postanı doğrula, sonra giriş yap.")}catch(e){status("Kayıt başarısız: "+e.message,true)}};
$("orvexLogout").onclick=()=>signOut(auth);
$("publishPost").onclick=async()=>{const text=$("postText").value.trim();if(!user||!user.emailVerified){status("Paylaşım için doğrulanmış hesapla giriş yapmalısın.",true);return}if(!text)return;try{await addDoc(collection(db,"orvexPosts"),{authorUid:user.uid,authorName:profile.displayName,text,hashtags:tagsOf(text),visibility:"public",createdAt:serverTimestamp()});$("postText").value="";$("charCount").textContent="0 / 700";$("publishPost").disabled=true;status("Gönderin ORVEX sunucusunda yayınlandı.")}catch(e){status("Gönderi yayınlanamadı: "+e.message,true)}};
$("postText").addEventListener("input",()=>{$("charCount").textContent=$("postText").value.length+" / 700";$("publishPost").disabled=!user||!user.emailVerified||!$("postText").value.trim()});
$("displayName").addEventListener("change",async()=>{if(!user||!profile)return;const displayName=$("displayName").value.trim().slice(0,32);if(displayName.length<2){$("displayName").value=profile.displayName;return}try{await setDoc(doc(db,"orvexProfiles",user.uid),{...profile,displayName,updatedAt:serverTimestamp()},{merge:true});profile.displayName=displayName;$("profileName").textContent=displayName;status("Profil sunucuya kaydedildi.")}catch(e){status("Profil kaydedilemedi: "+e.message,true)}});
document.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));if(filter==="following")status("Takip akışı sunucu tarafı takip sorgusu tamamlanana kadar kapalı.",true);else subscribeFeed()});
$("themeBtn").onclick=()=>document.body.classList.toggle("light");
onAuthStateChanged(auth,async u=>{
 stop();user=u;profile=null;
 if(!u){authUI(false);status("Sunucuya bağlı ORVEX. Gönderileri görmek ve paylaşmak için giriş yap.");$("socialFeed").replaceChildren();return}
 if(!u.emailVerified){authUI(false);status("Bu hesap için e-posta doğrulaması gerekiyor. E-postanı doğrulayıp yeniden giriş yap.",true);await signOut(auth);return}
 try{await ensureProfile(u);authUI(true);subscribeFeed()}catch(e){authUI(false);status("Hesap profili sunucudan alınamadı: "+e.message,true)}
});
