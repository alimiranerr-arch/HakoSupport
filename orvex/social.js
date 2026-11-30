"use strict";
(()=>{
 const $=id=>document.getElementById(id),KEY="orvex-community-v2",PROFILE="orvex-profile-v1",CHAT="orvex-direct-v1";
 const uid=()=>Math.random().toString(36).slice(2,10);
 let profile={name:"Miran"},filter="all",posts=[],chats=[],activeChat=null,imageData="";
 const seed=[{id:"welcome",name:"ORVEX",initial:"O",handle:"@orvex",text:"ORVEX'e hoş geldin! Burada kısa düşüncelerini paylaşabilir, videoları keşfedebilir ve arkadaşlarınla sohbet edebilirsin. ✨",created:Date.now()-7200000,likes:4,liked:false,reposts:0,reposted:false,comments:[],following:true,own:false,image:""},{id:"ideas",name:"Keşif Kulübü",initial:"K",handle:"@kesif",text:"Bugün ne keşfettin? Yeni bir oyun, ilginç bir bilgi ya da güzel bir video? #ORVEX #Keşfet",created:Date.now()-3600000,likes:2,liked:false,reposts:0,reposted:false,comments:[],following:false,own:false,image:""}];
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(posts));localStorage.setItem(PROFILE,JSON.stringify(profile));localStorage.setItem(CHAT,JSON.stringify(chats))}catch(e){console.warn("ORVEX local storage",e)}};
 const ago=t=>{let m=Math.max(1,Math.floor((Date.now()-t)/60000));return m<60?m+" dk önce":m<1440?Math.floor(m/60)+" sa önce":Math.floor(m/1440)+" gün önce"};
 const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 function render(){
  const feed=$("socialFeed");if(!feed)return;feed.replaceChildren();const list=posts.filter(p=>filter==="all"||p.following||p.own);
  if(!list.length)feed.append(make("div","empty-feed","Henüz gönderi yok. İlk paylaşımı sen yap!"));
  list.forEach(p=>{
   const card=make("article","social-post"),head=make("div","post-head");
   head.append(make("div","avatar",p.initial||p.name[0]),(()=>{const w=make("div","post-author");w.append(make("b","",p.name),make("small","",(p.handle||"@orvex")+" · "+ago(p.created)));return w})());
   if(!p.own&&p.id!=="welcome"){const f=make("button","post-follow",p.following?"Takiptesin":"＋ Takip et");f.onclick=()=>{p.following=!p.following;save();render()};head.append(f)}
   card.append(head,make("p","post-content",p.text));
   if(p.image){const im=make("img","post-image");im.src=p.image;im.alt="Gönderi görseli";card.append(im)}
   const acts=make("div","post-actions"),like=make("button",p.liked?"liked":"","♡ Beğen · "+p.likes),comment=make("button","","▢ Yanıtla · "+p.comments.length),repost=make("button",p.reposted?"liked":"","⟳ Yeniden paylaş · "+(p.reposts||0)),share=make("button","","↗ Kopyala");
   like.onclick=()=>{p.liked=!p.liked;p.likes=Math.max(0,p.likes+(p.liked?1:-1));save();render()};
   comment.onclick=()=>box.classList.toggle("open");
   repost.onclick=()=>{p.reposted=!p.reposted;p.reposts=Math.max(0,(p.reposts||0)+(p.reposted?1:-1));save();render()};
   share.onclick=async()=>{try{await navigator.clipboard.writeText(p.text);share.textContent="✓ Kopyalandı"}catch{share.textContent="Kopyalanamadı"}};
   acts.append(like,comment,repost,share);
   const box=make("div","post-comments"),listComments=make("div","post-comment-list");
   (p.comments||[]).forEach(c=>{const d=make("div","post-comment");d.append(make("b","",c.name),document.createTextNode(c.text));listComments.append(d)});
   const form=make("form","comment-entry"),input=make("input");input.maxLength=240;input.placeholder="Yanıtını yaz...";input.required=true;const send=make("button","","Yanıtla");form.append(input,send);
   form.onsubmit=e=>{e.preventDefault();const v=input.value.trim();if(!v)return;p.comments.push({name:profile.name,text:v});save();render();const target=[...document.querySelectorAll(".social-post")].find(x=>x.querySelector(".post-content")?.textContent===p.text);target?.querySelector(".post-comments")?.classList.add("open")};
   box.append(listComments,form);card.append(acts,box);feed.append(card);
  });
  $("myPostCount").textContent=posts.filter(p=>p.own).length;$("myLikeCount").textContent=posts.filter(p=>p.own).reduce((n,p)=>n+p.likes,0);
 }
 function syncProfile(){const n=profile.name.trim().slice(0,24)||"Miran";profile.name=n;$("displayName").value=n;$("profileName").textContent=n;$("profileAvatar").textContent=n[0].toUpperCase();$("composerAvatar").textContent=n[0].toUpperCase();save()}
 $("postText").addEventListener("input",()=>{$("charCount").textContent=$("postText").value.length+" / 700";$("publishPost").disabled=!$("postText").value.trim()&&!imageData});
 $("attachImage").onclick=()=>$("postImageInput").click();
 $("postImageInput").onchange=e=>{const f=e.target.files[0];if(!f)return;if(!f.type.startsWith("image/"))return alert("Lütfen görsel seç.");if(f.size>3*1024*1024)return alert("Görsel en fazla 3 MB olabilir.");const r=new FileReader();r.onload=()=>{imageData=r.result;$("postImagePreview").replaceChildren();const im=make("img","post-image");im.src=imageData;$("postImagePreview").append(im);$("publishPost").disabled=false};r.readAsDataURL(f)};
 $("publishPost").onclick=()=>{const text=$("postText").value.trim();if(!text&&!imageData)return;posts.unshift({id:uid(),name:profile.name,initial:profile.name[0].toUpperCase(),handle:"@"+profile.name.toLowerCase().replace(/[^a-z0-9_]/g,"").slice(0,18),text,created:Date.now(),likes:0,liked:false,reposts:0,reposted:false,comments:[],following:true,own:true,image:imageData});$("postText").value="";$("postImageInput").value="";$("postImagePreview").replaceChildren();imageData="";$("charCount").textContent="0 / 700";$("publishPost").disabled=true;save();filter="all";document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all"));render()};
 $("displayName").onchange=()=>{profile.name=$("displayName").value.trim()||"Miran";syncProfile();render()};
 document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));render()});
 const showStudio=()=>{$("studio").classList.add("visible");$("studio").scrollIntoView({behavior:"smooth"})};
 ["openStudioLink","openStudioSide","openStudioWidget"].forEach(id=>$(id)?.addEventListener("click",e=>{e.preventDefault();showStudio()}));
 $("backToFeed").onclick=()=>{$("studio").classList.remove("visible");$("community").scrollIntoView({behavior:"smooth"})};
 const openMessages=()=>{$("messages").scrollIntoView({behavior:"smooth",block:"start"});$("chatSearch").focus()};
 ["openMessagesNav","openMessagesSide","openMessagesWidget"].forEach(id=>$(id)?.addEventListener("click",e=>{e.preventDefault();openMessages()}));
 function renderContacts(){const root=$("chatContacts");root.replaceChildren();const q=$("chatSearch").value.toLowerCase();chats.filter(c=>c.name.toLowerCase().includes(q)).forEach(c=>{const b=make("button","contact"+(c.id===activeChat?" active":""));const info=make("span","contact-info");info.append(make("b","",c.name),make("small","",c.messages.length?c.messages[c.messages.length-1].text:"Henüz mesaj yok"));b.append(make("div","avatar",c.name[0].toUpperCase()),info);b.onclick=()=>selectChat(c.id);root.append(b)});if(!root.children.length)root.append(make("p","local-note","Henüz sohbet yok. Yeni sohbet başlat."))}
 function selectChat(id){activeChat=id;const c=chats.find(x=>x.id===id);$("chatEmpty").classList.add("hidden");$("chatActive").classList.remove("hidden");$("chatName").textContent=c.name;$("chatAvatar").textContent=c.name[0].toUpperCase();renderMessages();renderContacts()}
 function renderMessages(){const c=chats.find(x=>x.id===activeChat),root=$("chatMessages");if(!c)return;root.replaceChildren();c.messages.forEach(m=>{const d=make("div","bubble "+(m.mine?"mine":"theirs"),m.text);d.append(make("small","",new Date(m.time).toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"})));root.append(d)});root.scrollTop=root.scrollHeight}
 $("newChatBtn").onclick=()=>{const name=prompt("Sohbet için görünen bir isim yaz (ör. Arkadaşım):");if(!name||!name.trim())return;const c={id:uid(),name:name.trim().slice(0,32),messages:[]};chats.unshift(c);save();selectChat(c.id)};
 $("chatSearch").oninput=renderContacts;$("chatForm").onsubmit=e=>{e.preventDefault();const c=chats.find(x=>x.id===activeChat),v=$("chatInput").value.trim();if(!c||!v)return;c.messages.push({text:v,mine:true,time:Date.now()});$("chatInput").value="";save();renderMessages();renderContacts()};
 $("themeBtn").onclick=()=>{document.body.classList.toggle("light");const l=document.body.classList.contains("light");$("themeBtn").textContent=l?"☾":"☼";try{localStorage.setItem("orvex-theme",l?"light":"dark")}catch{}};
 try{const p=JSON.parse(localStorage.getItem(KEY)||"null");posts=Array.isArray(p)?p:seed;profile={...profile,...JSON.parse(localStorage.getItem(PROFILE)||"{}")};chats=JSON.parse(localStorage.getItem(CHAT)||"[]");if(localStorage.getItem("orvex-theme")==="light"){document.body.classList.add("light");$("themeBtn").textContent="☾"}}catch{posts=seed;chats=[]}
 syncProfile();render();renderContacts();
})();