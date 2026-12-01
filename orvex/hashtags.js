import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth,onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore,collection,query,where,orderBy,limit,onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
const app=initializeApp(firebaseConfig,"orvex-hashtags"),auth=getAuth(app),db=getFirestore(app),$=id=>document.getElementById(id);
let tag=new URLSearchParams(location.search).get("tag")||"",rows=[],stop=null;
const clean=s=>String(s||"").replace(/^#/,"").trim().toLocaleLowerCase("tr-TR");
function render(){
 const root=$("items");root.replaceChildren();
 const shown=rows.filter(p=>!tag||(p.hashtags||[]).includes(clean(tag)));
 $("heading").textContent=tag?"#"+clean(tag)+" gönderileri":"Son herkese açık gönderiler";
 $("tagLabel").textContent="SUNUCUDAKİ SONUÇLAR";$("count").textContent=shown.length+" gönderi";
 if(!shown.length){const p=document.createElement("p");p.className="empty";p.textContent=tag?"Bu hashtag ile eşleşen herkese açık gönderi yok.":"Henüz herkese açık gönderi yok.";root.append(p)}
 shown.forEach(p=>{const card=document.createElement("article");card.className="item";const type=document.createElement("small");type.textContent="SUNUCUDA YAYINLANAN GÖNDERİ";const h=document.createElement("h3");h.textContent=p.authorName||"ORVEX üyesi";const body=document.createElement("p");body.textContent=p.text||"";const date=document.createElement("div");date.className="meta";date.textContent=p.createdAt?.toDate?p.createdAt.toDate().toLocaleString("tr-TR"):"";const chips=document.createElement("div");chips.className="chips";(p.hashtags||[]).forEach(t=>{const b=document.createElement("button");b.className="chip";b.textContent="#"+t;b.onclick=()=>{tag=t;$("search").value=t;render()};chips.append(b)});card.append(type,h,body,date,chips);root.append(card)});
}
function subscribe(){
 if(stop)stop();const base=[where("visibility","==","public"),orderBy("createdAt","desc"),limit(100)];
 const q=tag?[where("visibility","==","public"),where("hashtags","array-contains",clean(tag)),orderBy("createdAt","desc"),limit(100)]:base;
 stop=onSnapshot(query(collection(db,"orvexPosts"),...q),s=>{rows=s.docs.map(d=>({id:d.id,...d.data()}));render();const popular=$("popular");popular.replaceChildren();const freq={};rows.forEach(p=>(p.hashtags||[]).forEach(t=>freq[t]=(freq[t]||0)+1));Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,18).forEach(([t,n])=>{const b=document.createElement("button");b.className="chip";b.textContent="#"+t+" · "+n;b.onclick=()=>{tag=t;$("search").value=t;subscribe()};popular.append(b)});},e=>{const p=document.createElement("p");p.className="empty";p.textContent="Hashtag verileri sunucudan alınamadı: "+e.message;$("items").replaceChildren(p)});
}
$("searchForm").onsubmit=e=>{e.preventDefault();tag=clean($("search").value);subscribe()};
$("search").value=tag;
document.querySelectorAll("[data-kind]").forEach(b=>{b.disabled=b.dataset.kind!=="all"&&b.dataset.kind!=="post";b.title=b.disabled?"Bu içerik türü için sunucu modülü henüz etkin değil.":"";b.onclick=()=>{if(!b.disabled){document.querySelectorAll("[data-kind]").forEach(x=>x.classList.toggle("active",x===b));render()}}});
onAuthStateChanged(auth,u=>{if(!u||!u.emailVerified){$("items").replaceChildren();const p=document.createElement("p");p.className="empty";p.textContent="Hashtag akışı için doğrulanmış ORVEX hesabıyla giriş yapmalısın."; $("items").append(p);if(stop){stop();stop=null}return}subscribe()});
