"use strict";
(()=>{
 const $=id=>document.getElementById(id), KEY="orvex-community-v1", PROFILE="orvex-profile-v1";
 const uid=()=>Math.random().toString(36).slice(2,10);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let profile={name:"Miran"}, filter="all", posts=[];
 const seed=[
  {id:"welcome",name:"ORVEX Topluluk",initial:"O",text:"ORVEX'e hoş geldin! Burada fikirlerini paylaşabilir, toplulukla etkileşime geçebilir ve Clips akışını keşfedebilirsin. ✨",created:Date.now()-7200000,likes:4,liked:false,comments:[],following:true,own:false},
  {id:"ideas",name:"Üretken Zihinler",initial:"Ü",text:"Bir sonraki topluluk etkinliği için ne tür bir anket hazırlayalım? Bilim, teknoloji, oyun veya okul projeleri? Fikirlerini yorumlara bırak!",created:Date.now()-3600000,likes:2,liked:false,comments:[],following:false,own:false}
 ];
 function persist(){try{localStorage.setItem(KEY,JSON.stringify(posts));localStorage.setItem(PROFILE,JSON.stringify(profile))}catch(e){console.warn("ORVEX local save failed",e)}}
 function ago(t){const m=Math.max(1,Math.floor((Date.now()-t)/60000));return m<60?m+" dk önce":m<1440?Math.floor(m/60)+" sa önce":Math.floor(m/1440)+" gün önce"}
 function render(){
  const feed=$("socialFeed");if(!feed)return;feed.replaceChildren();
  const visible=posts.filter(p=>filter==="all"||p.following||p.own);
  if(!visible.length){const d=document.createElement("div");d.className="empty-feed";d.textContent="Bu akışta henüz gönderi yok. İlk paylaşımı sen yap!";feed.append(d)}
  visible.forEach(p=>{
   const card=document.createElement("article");card.className="social-post";
   const head=document.createElement("div");head.className="post-head";
   const av=document.createElement("div");av.className="avatar";av.textContent=p.initial||p.name.slice(0,1).toUpperCase();
   const who=document.createElement("div");who.className="post-author";const name=document.createElement("b");name.textContent=p.name;const time=document.createElement("small");time.textContent=ago(p.created);who.append(name,time);head.append(av,who);
   if(!p.own&&p.id!=="welcome"){const follow=document.createElement("button");follow.className="post-follow";follow.textContent=p.following?"Takiptesin":"＋ Takip et";follow.onclick=()=>{p.following=!p.following;persist();render()};head.append(follow)}
   const body=document.createElement("p");body.className="post-content";body.textContent=p.text;
   const actions=document.createElement("div");actions.className="post-actions";
   const like=document.createElement("button");like.className=p.liked?"liked":"";like.textContent=(p.liked?"♥":"♡")+" Beğen · "+p.likes;like.onclick=()=>{p.liked=!p.liked;p.likes=Math.max(0,p.likes+(p.liked?1:-1));persist();render()};
   const comments=document.createElement("button");comments.textContent="▢ Yorum · "+p.comments.length;comments.onclick=()=>box.classList.toggle("open");
   const share=document.createElement("button");share.textContent="↗ Paylaş";share.onclick=async()=>{try{await navigator.clipboard.writeText(p.text);share.textContent="✓ Kopyalandı"}catch{share.textContent="Paylaşım metni: "+p.text.slice(0,25)}};
   actions.append(like,comments,share);
   const box=document.createElement("div");box.className="post-comments";const list=document.createElement("div");list.className="post-comment-list";
   p.comments.forEach(c=>{const row=document.createElement("div");row.className="post-comment";const b=document.createElement("b");b.textContent=c.name;row.append(b,document.createTextNode(c.text));list.append(row)});
   const form=document.createElement("form");form.className="comment-entry";const input=document.createElement("input");input.maxLength=240;input.placeholder="Yorum yaz...";input.required=true;const send=document.createElement("button");send.textContent="Gönder";form.append(input,send);form.onsubmit=e=>{e.preventDefault();const value=input.value.trim();if(!value)return;p.comments.push({name:profile.name,text:value});persist();render();const target=[...document.querySelectorAll(".social-post")].find(x=>x.querySelector(".post-content")?.textContent===p.text);target?.querySelector(".post-comments")?.classList.add("open")};
   box.append(list,form);card.append(head,body,actions,box);feed.append(card);
  });
  $("myPostCount").textContent=posts.filter(p=>p.own).length;$("myLikeCount").textContent=posts.filter(p=>p.own).reduce((n,p)=>n+p.likes,0);
 }
 function syncName(){const value=profile.name.trim().slice(0,24)||"Miran";profile.name=value;$("displayName").value=value;$("profileName").textContent=value;$("profileAvatar").textContent=value[0].toUpperCase();$("composerAvatar").textContent=value[0].toUpperCase();persist()}
 $("postText").addEventListener("input",()=>{const n=$("postText").value.length;$("charCount").textContent=n+" / 700";$("publishPost").disabled=!$("postText").value.trim()});
 $("publishPost").onclick=()=>{const text=$("postText").value.trim();if(!text)return;posts.unshift({id:uid(),name:profile.name,initial:profile.name[0].toUpperCase(),text,created:Date.now(),likes:0,liked:false,comments:[],following:true,own:true});$("postText").value="";$("charCount").textContent="0 / 700";$("publishPost").disabled=true;persist();filter="all";document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all"));render()};
 $("displayName").onchange=()=>{profile.name=$("displayName").value.trim().slice(0,24)||"Miran";syncName();render()};
 document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));render()});
 function studio(){ $("studio").classList.add("visible");$("studio").scrollIntoView({behavior:"smooth"});}
 ["openStudioLink","openStudioSide","openStudioWidget"].forEach(id=>$(id)?.addEventListener("click",e=>{e.preventDefault();studio()}));
 $("backToFeed").onclick=()=>{ $("studio").classList.remove("visible");$("community").scrollIntoView({behavior:"smooth"});};
 $("themeBtn").onclick=()=>{document.body.classList.toggle("light");$("themeBtn").textContent=document.body.classList.contains("light")?"☾":"☼";try{localStorage.setItem("orvex-theme",document.body.classList.contains("light")?"light":"dark")}catch{}};
 try{const saved=JSON.parse(localStorage.getItem(KEY)||"null");posts=Array.isArray(saved)?saved:seed;profile={...profile,...JSON.parse(localStorage.getItem(PROFILE)||"{}")};if(localStorage.getItem("orvex-theme")==="light"){document.body.classList.add("light");$("themeBtn").textContent="☾"}}catch{posts=seed}
 syncName();render();
})();