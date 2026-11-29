"use strict";
(async function(){
 const root=document.getElementById("results"),search=document.getElementById("search"),site=document.getElementById("site");
 try{
  const response=await fetch("errors/catalog.json",{cache:"no-store"});if(!response.ok)throw new Error("Katalog alınamadı ("+response.status+")");
  const catalog=await response.json();
  catalog.sites.forEach(s=>{const o=document.createElement("option");o.value=s.id;o.textContent=s.name;site.append(o)});
  const all=catalog.sites.flatMap(s=>s.codes.map(c=>({...c,siteName:s.name,siteId:s.id})));
  function render(){
   const q=search.value.trim().toLocaleLowerCase("tr-TR"),filter=site.value;
   const matches=all.filter(c=>(filter==="all"||c.siteId===filter)&&[c.code,c.title,c.message,c.fix,c.causes?.join(" ")||""].join(" ").toLocaleLowerCase("tr-TR").includes(q));
   root.replaceChildren();
   if(!matches.length){const p=document.createElement("p");p.className="empty";p.textContent="Bu aramayla eşleşen hata kodu bulunamadı.";root.append(p);return}
   matches.forEach(c=>{
    const card=document.createElement("article");card.className="code-card";
    const id=document.createElement("div");id.className="code-id";id.textContent=c.code+" · "+c.siteName;
    const h=document.createElement("h3");h.textContent=c.title;
    const p=document.createElement("p");p.textContent=c.message;
    const fix=document.createElement("div");fix.className="code-fix";fix.textContent="Öneri: "+c.fix;
    card.append(id,h,p,fix);
    if(c.causes?.length){const small=document.createElement("p");small.textContent="Kaynakta görülen tetikleyiciler: "+c.causes.join(", ");card.append(small)}
    root.append(card);
   });
  }
  search.addEventListener("input",render);site.addEventListener("change",render);render();
 }catch(error){root.textContent="Hata kataloğu yüklenemedi: "+error.message}
})();