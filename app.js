import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, query, where, orderBy, onSnapshot, serverTimestamp, doc, updateDoc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);

const supportParams=new URLSearchParams(location.search);
if(["octopus-aquaworld","orvex"].includes(supportParams.get("source"))){
  const source=supportParams.get("source");
  const code=supportParams.get("code")||"";
  const title=supportParams.get("title")||(source==="orvex"?"ORVEX hata bildirimi":"OCTOPUS AquaWorld hata bildirimi");
  const description=supportParams.get("description")||(source==="orvex"?"ORVEX form oluşturucusunda yaşadığım sorun.":"AquaWorld üzerinden destek sayfasına yönlendirildim.");
  if($("bugTitle"))$("bugTitle").value=title.slice(0,120);
  if($("bugErrorCode"))$("bugErrorCode").value=code.slice(0,40);
  if($("bugDescription"))$("bugDescription").value=description.slice(0,4000);
}

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app), functions = getFunctions(app);
const redeemMainHandoff = httpsCallable(functions, "redeemMainSiteHandoff");
const completeMainLink = httpsCallable(functions, "completeMainSiteLink");
const submitBugReportCall = httpsCallable(functions, "submitBugReport");
const publishBugReportCall = httpsCallable(functions, "publishBugReport");
const reviewHelpyQuotaRequestCall = httpsCallable(functions, "reviewHelpyQuotaRequest");
const banSupportAccountCall = httpsCallable(functions, "banSupportAccount");
let mode="login", currentUser=null, isAdmin=false, profile=null, activeChatId=null, selectedAdminChatId=null;
let stops=[], mainIdentity=null;
const DEFAULT_SITES=[{id:"matematiksite",name:"MatematikSİTE"},{id:"orvex",name:"ORVEX"},{id:"octopus-aquaworld",name:"OCTOPUS AquaWorld"}];
const DEFAULT_SITE=DEFAULT_SITES[0];
const OWNER_EMAIL="alimiranerr@gmail.com";
function clientDeviceInfo(){
  const ua=String(navigator.userAgent||"").slice(0,400);
  const platform=String(navigator.userAgentData?.platform||navigator.platform||"Bilinmiyor").slice(0,80);
  const browser=/Edg\//.test(ua)?"Edge":/Chrome\//.test(ua)?"Chrome":/Firefox\//.test(ua)?"Firefox":/Safari\//.test(ua)?"Safari":"Diğer";
  return {deviceType:/Mobi|Android|iPhone|iPad/i.test(ua)?"Mobil":"Masaüstü",platform,browser,language:String(navigator.language||"").slice(0,20),userAgent:ua};
}
function deviceSummary(info){
  if(!info)return "Cihaz bilgisi: Bu kayıt oluşturulurken alınmamış.";
  return "Cihaz: "+(info.deviceType||"Bilinmiyor")+" · "+(info.platform||"Bilinmiyor")+" · "+(info.browser||"Bilinmiyor")+" · "+(info.language||"");
}
function appendBanButton(container,uid,email){
  if(!isAdmin||!uid||(String(email||"").toLowerCase()===OWNER_EMAIL))return;
  const ban=document.createElement("button");ban.className="btn secondary";ban.textContent="⛔ Banla";
  ban.onclick=async()=>{
    if(!confirm((email||uid)+" hesabını HakoSupport'ta banlamak istiyor musun?"))return;
    ban.disabled=true;
    try{
      await banSupportAccountCall({targetUid:uid,email});
      ban.textContent="Banlandı";
    }catch(err){alert("Ban işlemi başarısız: "+err.message);ban.disabled=false;}
  };
  container.append(ban);
}
// Firebase doğrulama ekranı işlemi tamamladıktan sonra kullanıcıyı tekrar destek sitesine döndürür.
const EMAIL_ACTION_SETTINGS={url:"https://alimiranerr-arch.github.io/HakoSupport/?emailVerified=1",handleCodeInApp:false};
const TURNSTILE_SITE_KEY="0x4AAAAAAGZ3X_U1H_sXM3HG";
const TURNSTILE_VERIFY_URL="https://hako-security.alimiranerr.workers.dev/verify";
const TURNSTILE_PASS_KEY="hako_turnstile_pass_until_v1";
const TURNSTILE_PASS_MS=30*60*1000;
const turnstileWidgetIds=new Map();
function hasRecentTurnstilePass(){
  try{
    const until=Number(localStorage.getItem(TURNSTILE_PASS_KEY)||0);
    if(until>Date.now())return true;
    localStorage.removeItem(TURNSTILE_PASS_KEY);
  }catch{}
  return false;
}
function rememberTurnstilePass(){
  try{localStorage.setItem(TURNSTILE_PASS_KEY,String(Date.now()+TURNSTILE_PASS_MS));}catch{}
}
function waitForTurnstile(){
  if(window.turnstile)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const started=Date.now();
    const timer=setInterval(()=>{
      if(window.turnstile){clearInterval(timer);resolve();}
      else if(Date.now()-started>12000){clearInterval(timer);reject(new Error("Turnstile yüklenemedi."));}
    },100);
  });
}
async function requireTurnstile(containerId,messageId){
  if(hasRecentTurnstilePass())return true;
  let widgetId=turnstileWidgetIds.get(containerId);
  try{
    await waitForTurnstile();
    if(widgetId===undefined){
      const container=$(containerId);
      if(!container)throw new Error("Güvenlik alanı bulunamadı.");
      widgetId=window.turnstile.render(container,{
        sitekey:TURNSTILE_SITE_KEY,
        theme:window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light",
        callback:()=>setMsg(messageId,"Doğrulama tamamlandı. İşlemi yeniden gönder."),
        "expired-callback":()=>setMsg(messageId,"Doğrulama süresi doldu. Yeniden doğrula.",true),
        "error-callback":()=>setMsg(messageId,"Güvenlik doğrulaması yüklenemedi.",true)
      });
      turnstileWidgetIds.set(containerId,widgetId);
      setMsg(messageId,"Önce güvenlik doğrulamasını tamamla, ardından tekrar gönder.");
      return false;
    }
    const token=window.turnstile.getResponse(widgetId);
    if(!token){
      setMsg(messageId,"Güvenlik doğrulamasını tamamla, ardından tekrar gönder.",true);
      return false;
    }
    const response=await fetch(TURNSTILE_VERIFY_URL,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({token})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok||result.ok!==true)throw new Error(result.error||"Doğrulama reddedildi.");
    rememberTurnstilePass();
    window.turnstile.reset(widgetId);
    return true;
  }catch(error){
    if(widgetId!==undefined&&window.turnstile){
      try{window.turnstile.reset(widgetId)}catch{}
    }
    setMsg(messageId,"Güvenlik kontrolü yapılamadı. Biraz sonra tekrar dene. "+(error.message||""),true);
    return false;
  }
}

function stopAll(){stops.forEach(fn=>{try{fn()}catch{}});stops=[];}
function setMsg(id,text,error=false){$(id).textContent=text;$(id).classList.toggle("error",error)}
function supportErrorCode(e){
 const code=String(e?.code||"");
 if(["auth/email-already-in-use","auth/invalid-credential","auth/weak-password","auth/invalid-email","auth/user-not-found","auth/wrong-password"].includes(code))return "HAKO-1001";
 if(code==="auth/too-many-requests")return "HAKO-1002";
 if(code.includes("permission-denied")||code==="permission-denied")return "HAKO-2001";
 if(code.includes("unavailable")||code.includes("network"))return "HAKO-2001";
 return "HAKO-4001";
}
function authError(e){const m={"auth/email-already-in-use":"Bu e-posta zaten kayıtlı.","auth/invalid-credential":"E-posta veya şifre hatalı.","auth/weak-password":"Şifre en az 6 karakter olmalı.","auth/invalid-email":"E-posta adresi geçersiz.","auth/too-many-requests":"Çok fazla deneme yapıldı. Biraz sonra tekrar dene."};return supportErrorCode(e)+" · "+(m[e.code]||e.message||"Bilinmeyen hata")}
async function acceptMainHandoff(){
  const params=new URLSearchParams(location.hash.slice(1));
  const ticket=params.get("handoff");
  if(!ticket)return;
  history.replaceState(null,"",location.pathname+location.search);
  try{
    const result=await redeemMainHandoff({ticket});
    mainIdentity=result.data;
    $("email").value=mainIdentity.email;
    $("email").readOnly=true;
    document.querySelector('.tab[data-tab="signup"]')?.click();
    setMsg("authMessage","Ana Matematik Macerası hesabın doğrulandı. Şimdi HakoSupport için ayrı bir şifre belirle.");
    if(currentUser){await completeMainLink({linkId:mainIdentity.linkId});mainIdentity=null;location.reload();}
  }catch(error){
    setMsg("authMessage","HAKO-3002 · Ana hesap bağlantısı doğrulanamadı: "+(error.message||"Bilinmeyen hata"),true);
  }
}
acceptMainHandoff();


document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{
  mode=b.dataset.tab;document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));
  $("authSubmit").textContent=mode==="login"?"Giriş yap":"Onay için başvur";
  $("siteField").classList.toggle("hidden",mode==="login");
  $("password").autocomplete=mode==="login"?"current-password":"new-password";setMsg("authMessage","");
}));

async function encodeSignupAvatar(file){if(!file)return "";if(file.size>5*1024*1024||!["image/png","image/jpeg","image/webp"].includes(file.type))throw new Error("Profil fotoğrafı JPG, PNG veya WebP olmalı ve 5 MB sınırını aşmamalı.");const image=new Image(),url=URL.createObjectURL(file);try{image.src=url;await image.decode();const canvas=document.createElement("canvas"),scale=Math.min(1,512/Math.max(image.width,image.height));canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);const data=canvas.toDataURL("image/jpeg",.78);if(data.length>240000)throw new Error("Profil fotoğrafı çok büyük. Daha küçük bir görsel seç.");return data;}finally{URL.revokeObjectURL(url);}}
async function signupAvatarFingerprint(data){if(!data)return "";const raw=atob(data.split(",")[1]||""),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);const hash=await crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,"0")).join("");}

$("authForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!(await requireTurnstile("authTurnstile","authMessage")))return;setMsg("authMessage","İşlem yapılıyor...");
  try{
    const email=$("email").value.trim(),password=$("password").value;
    if(mode==="signup"){
      if(mainIdentity&&email.toLowerCase()!==mainIdentity.email.toLowerCase())throw new Error("Bağlanan ana hesap e-postasıyla eşleşmeli.");
      const siteId=mainIdentity?"matematiksite":"hakosupport";
      const displayName=$("signupDisplayName")?.value.trim()||email.split("@")[0];
      const description=$("signupProfileDescription")?.value.trim()||"";
      const avatarData=await encodeSignupAvatar($("signupProfileImage")?.files?.[0]);
      const avatarFingerprint=await signupAvatarFingerprint(avatarData);
      const cred=await createUserWithEmailAndPassword(auth,email,password);
      const avatarNames=["025a9fe9e7b4a0f6c9112a5f4d49d633.jpg","040aa989424879495621dc01f937c492.jpg","060a4bdd5ce0a256673ad1047f73075d.jpg","0db658c9ec53463aeefc316df4977a1a.jpg","0e5ad9c21d975f91c2876015cc44871b.jpg","0ebfc466dfbaad371adcf64352b25a48.jpg","1b39634ff5d4edfb9103c903f6c18841.jpg","1ca4d566be6609d423c32337e77c2638.jpg","1e34cb6e84a4feb6f6873af74893289a.jpg","227b9634f0add439fc3719bf916bb8a3.jpg","22aa6d8222765d2cf2def9f42441b637.jpg","23afc7a1b943845eb512ffcaeb3f8e75.jpg","2a36e5f21358afb28c0aed49506a5ac6.jpg","2ae2a76dc88a4447e134003d79123382.jpg","31ef8811af624b3856a864484f7ada3c.jpg","3466387e7197dde691a58f3f530e524a.jpg","3a441da824b0a2a4c18e8471883ca206.jpg","462508f70d8b21644aa0721478894da1.jpg","48dbb5b5db1b7c872094431327abb327.jpg","5d6258ab6d29303376392b31ca5ace52.jpg","60a1993893669a445b6c83d5a1b46e2f.jpg","616cfb48ac41a896c9b1688b94fc5463.jpg","61a75028e9aadbf526b8d6fb512b94db.jpg","68a78d614e2ded0d7e58e2353d78782c.jpg","6b56dad5e2fa0aeace691f66f7a2dcfd.jpg","6ded27fbb3d24edab70bc6f76e37a5fc.jpg","741226e865d4c40c17f791c72f554293.jpg","75aafcdbe59f344461f1f707b1e3f812.jpg","76fa7efeb193435856908355ec8ae166.jpg","7fe1f1434214cbd59528f0d99781b327.jpg","810f62fb116f5a441a7334c536a79c05.jpg","85102120837e27dce74343d59ff2d6d3.jpg","858ef2977b9f5c9f26eea33560b70358.jpg","8ee377c7fe730aa8d954e2ca24e79f55.jpg","92509a794ef2f852b0b512aa69bc28ec.jpg","a0727f73982fe748cd49651090d3849f.jpg","a5d9434de7f41dc00f6adeaf2ef50586.jpg","ab2e12d2d6a6719836c83873997aaeac.jpg","b335ecd186e7a7e8913c41418ce9c9c0.jpg","b3866cfdc85d801f3327581b9c6263cf.jpg","b3e536198577745ff60e75332dd4c03c.jpg","b6e582949b991b8687309ff5b9a288d7.jpg","b95b6b00f1d2cdbe6377b25718807ca5.jpg","bd6494923ce87c1dea50176ffbbc1675.jpg","c72ac4a57f5267b8a88d74f2563f228b.jpg","d582fbddf4375b90179abab9de6db511.jpg","d6fc4b14181a20fc182df4340bb89689.jpg","db9500b773fd6c393ba6133fe1c841be.jpg","e2b9680ebaab3833fb4abdd7a3eb7728.jpg","e5a11b3255ea34a30f54060efb3a4c16.jpg","e74aabe85338995ae5476b4a5dc3af89.jpg","ee2ffefaeaef39ced8a00beb90f88d7e.jpg","ee4db985d9e80e86cdb968959741b065.jpg","f34b0b2b039055ea6596c159bf0adc78.jpg","f6968c7d591cd171be1df29b151c0763.jpg","fd36d0885fa24cb9b027c41e8717408b.jpg"];
      let avatarHash=0;for(const ch of cred.user.uid)avatarHash=(avatarHash*31+ch.charCodeAt(0))>>>0;const avatarName="e6807b2cccdca8743231481b3d6f28ff.jpg";
      const avatarUrl="https://raw.githubusercontent.com/alimiranerr-arch/MalzemeSevkiyatDeposuHAKO/main/"+avatarName;
      await setDoc(doc(db,"users",cred.user.uid),{uid:cred.user.uid,email:cred.user.email,siteId,status:"pending",rank:"Kullanıcı",title:"",profileDescription:description,profileImage:avatarData,deviceInfo:clientDeviceInfo(),createdAt:serverTimestamp()});
      await setDoc(doc(db,"publicProfiles",cred.user.uid),{uid:cred.user.uid,displayName,description,title:"",rank:"Kullanıcı",avatarUrl:avatarData?"":avatarUrl,avatarData,avatarFingerprint:avatarFingerprint||"asset:generic",isModerator:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      if(mainIdentity){await completeMainLink({linkId:mainIdentity.linkId});mainIdentity=null;}
      await sendEmailVerification(cred.user,EMAIL_ACTION_SETTINGS);
      startVerificationCooldown(1800,cred.user.uid);
      setMsg("authMessage","Doğrulama bağlantısını e-postana gönderdik. 30 dakika boyunca yeni bağlantı isteyemezsin. Bu sayfada kal; bağlantıya tıkladıktan sonra Durumu yenile butonunu kullan. Başvurun ayrıca yönetici onayı bekleyecek.");
    }else {
      const cred=await signInWithEmailAndPassword(auth,email,password);
      await cred.user.reload();
      if(mainIdentity){if(email.toLowerCase()!==mainIdentity.email.toLowerCase())throw new Error("Ana site ve destek hesabı e-postaları eşleşmiyor.");await completeMainLink({linkId:mainIdentity.linkId});mainIdentity=null;}
      if(!cred.user.emailVerified){
        setMsg("authMessage","E-posta adresin henüz doğrulanmamış. Girişin açık kaldı; aşağıdaki ekrandan yeni doğrulama bağlantısı isteyebilirsin.",true);
      }
    }
  }catch(err){setMsg("authMessage",authError(err),true)}
});
$("logoutBtn").onclick=()=>signOut(auth);
let verificationCooldownTimer=null;
const verificationCooldownKey=(uid=currentUser?.uid)=> "hako_verification_resend_until_"+(uid||"");
function updateVerificationCooldown(){
  const button=$("resendVerificationBtn");
  if(!button)return;
  const until=Number(localStorage.getItem(verificationCooldownKey())||0);
  const remaining=Math.max(0,Math.ceil((until-Date.now())/1000));
  if(remaining>0){
    button.disabled=true;
    button.textContent="Tekrar gönder ("+String(Math.floor(remaining/60)).padStart(2,"0")+":"+String(remaining%60).padStart(2,"0")+")";
  }else{
    button.disabled=false;
    button.textContent="Doğrulama e-postasını tekrar gönder";
    if(verificationCooldownTimer){clearInterval(verificationCooldownTimer);verificationCooldownTimer=null;}
    localStorage.removeItem(verificationCooldownKey());
  }
}
function startVerificationCooldown(seconds=1800,uid=currentUser?.uid){
  if(!uid)return;
  localStorage.setItem(verificationCooldownKey(uid),String(Date.now()+seconds*1000));
  if(currentUser?.uid===uid)updateVerificationCooldown();
  if(verificationCooldownTimer)clearInterval(verificationCooldownTimer);
  verificationCooldownTimer=setInterval(updateVerificationCooldown,1000);
}
$("refreshStatusBtn").onclick=async()=>{
  const button=$("refreshStatusBtn");
  button.disabled=true;
  setMsg("verificationMessage","Hesap durumu kontrol ediliyor...");
  try{
    if(currentUser){
      await currentUser.reload();
      currentUser=auth.currentUser;
      isAdmin=(currentUser?.email||"").toLowerCase()===OWNER_EMAIL && currentUser.emailVerified===true;
      if(isAdmin){
        showApprovedApp();
        setMsg("verificationMessage","E-posta doğrulandı. Yönetici hesabın açıldı.");
      }else{
        if(currentUser?.emailVerified){
          location.reload();
          return;
        }
        setMsg("verificationMessage","E-posta doğrulaması henüz tamamlanmamış. Gelen kutundaki en son bağlantıyı aç veya 30 dakikalık sayaç bittikten sonra yeni bağlantı iste.");
      }
    }else{
      setMsg("verificationMessage","Oturum bulunamadı. Sayfayı yenileyip tekrar giriş yap.");
    }
  }catch(err){
    setMsg("verificationMessage","Durum kontrol edilemedi: "+(err.code||"")+" "+(err.message||"Bilinmeyen hata"),true);
  }finally{button.disabled=false;}
};
$("resendVerificationBtn").onclick=async()=>{
  const button=$("resendVerificationBtn");
  if(!currentUser){setMsg("verificationMessage","Önce hesabına giriş yap.",true);return;}
  if(button.disabled)return;
  button.disabled=true;setMsg("verificationMessage","Doğrulama e-postası gönderiliyor...");
  try{
    await currentUser.reload();
    currentUser=auth.currentUser;
    if(currentUser.emailVerified){
      setMsg("verificationMessage","E-posta adresin zaten doğrulanmış. Durumu yenile butonuna bas.");
      button.disabled=false;
      return;
    }
    await sendEmailVerification(currentUser,EMAIL_ACTION_SETTINGS);
    startVerificationCooldown(1800);
    setMsg("verificationMessage","Yeni doğrulama e-postası gönderildi. Yalnızca en son gelen e-postadaki bağlantıya bir kez tıkla. Tekrar gönderme için 30 dakikalık sayaç başladı.");
  }catch(err){
    if(err.code==="auth/too-many-requests")startVerificationCooldown(1800);
    else button.disabled=false;
    setMsg("verificationMessage","E-posta gönderilemedi: "+(err.code||"")+" "+(err.message||"Bilinmeyen hata"),true);
  }
};

$("bugReportForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!currentUser||(!isAdmin&&profile?.status!=="approved"))return;
  const button=$("bugReportForm").querySelector("button[type=submit]");
  if(button)button.disabled=true;
  setMsg("bugReportMessage","Bildirimin gönderiliyor...");
  try{
    if(!(await requireTurnstile("bugTurnstile","bugReportMessage")))return;
    const result=await submitBugReportCall({title:$("bugTitle").value.trim(),description:$("bugDescription").value.trim(),errorCode:$("bugErrorCode").value.trim(),deviceInfo:clientDeviceInfo()});
    $("bugReportForm").reset();setMsg("bugReportMessage","Bildirimin alındı! HakoSupport yöneticisi inceleyecek. Bildirim no: "+result.data.reportId);
  }catch(err){setMsg("bugReportMessage","Bildirim gönderilemedi: "+(err.message||"Bilinmeyen hata"),true);}
  finally{if(button)button.disabled=false;}
});

const ticketDropZone=$("ticketDropZone"),ticketFileInput=$("ticketAttachment");
if(ticketDropZone&&ticketFileInput){
 const showTicketFile=()=>{$("ticketFileName").textContent=ticketFileInput.files?.length?[...ticketFileInput.files].map(f=>f.name+" ("+(f.size/1024/1024).toFixed(1)+" MB)").join(" · "):"Henüz dosya seçilmedi.";};
 ticketDropZone.addEventListener("click",()=>ticketFileInput.click());
 ticketDropZone.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();ticketFileInput.click();}});
 ticketFileInput.addEventListener("change",showTicketFile);
 ["dragenter","dragover"].forEach(type=>ticketDropZone.addEventListener(type,e=>{e.preventDefault();ticketDropZone.classList.add("drag-over");}));
 ["dragleave","drop"].forEach(type=>ticketDropZone.addEventListener(type,e=>{e.preventDefault();ticketDropZone.classList.remove("drag-over");}));
 ticketDropZone.addEventListener("drop",e=>{
  const files=[...(e.dataTransfer?.files||[])];if(!files.length)return;
  const transfer=new DataTransfer();[...ticketFileInput.files,...files].forEach(file=>transfer.items.add(file));ticketFileInput.files=transfer.files;showTicketFile();
 });
}
$("ticketForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!currentUser||(!isAdmin&&profile?.status!=="approved"))return;
  const files=[...($("ticketAttachment")?.files||[])];
  const allowed=["image/png","image/jpeg","image/gif","image/webp"];
  if(files.length>10){setMsg("ticketMessage","En fazla 10 dosya ekleyebilirsin.",true);return;}
  const invalid=files.find(file=>file.size>50*1024*1024||file.size===0||!allowed.includes(file.type));
  if(invalid){setMsg("ticketMessage",invalid.size>50*1024*1024?invalid.name+" 50 MB sınırını aşıyor.":"Yalnızca PNG/JPEG/GIF/WebP dosyaları ekleyebilirsin.",true);return;}
  try{
    if(!(await requireTurnstile("ticketTurnstile","ticketMessage")))return;
    const ticketRef=await addDoc(collection(db,"tickets"),{uid:currentUser.uid,email:currentUser.email,siteId:isAdmin?($("adminSiteFilter")?.value||DEFAULT_SITE.id):profile.siteId,category:$("category").value,subject:$("subject").value.trim(),description:$("description").value.trim(),deviceInfo:clientDeviceInfo(),status:"open",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
    const attachments=[];
    if(files.length){
      let worker=String(window.MMStorageWorkerUrl||"");while(worker.endsWith("/"))worker=worker.slice(0,-1);
      if(!worker)throw Error("Dosya sunucusu henüz yapılandırılmadı; talebin kaydedildi ancak ekler yüklenemedi.");
      const token=await currentUser.getIdToken();
      for(const file of files){
        const response=await fetch(worker+"/v1/support-upload?ticketId="+encodeURIComponent(ticketRef.id),{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":file.type},body:file});
        const result=await response.json().catch(()=>({}));
        if(!response.ok||!result.path)throw Error(result.message||result.error||file.name+" yüklenemedi.");
        attachments.push({path:result.path,type:file.type,name:file.name,size:file.size});
      }
      await updateDoc(ticketRef,{attachments,updatedAt:serverTimestamp()});
    }
    $("ticketForm").reset();setMsg("ticketMessage",files.length?("Talebin ve "+files.length+" dosyan gönderildi!"):"Talebin alındı!");
  }catch(err){setMsg("ticketMessage","Talep/dosya işlemi: "+err.message,true);}
});
$("startChatBtn").onclick=async()=>{
  try{if(!(await requireTurnstile("chatTurnstile","chatMessage")))return;if(!activeChatId){const siteId=isAdmin?DEFAULT_SITE.id:profile.siteId;const ref=await addDoc(collection(db,"chats"),{uid:currentUser.uid,email:currentUser.email,siteId,deviceInfo:clientDeviceInfo(),status:"open",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});activeChatId=ref.id;watchUserMessages()}
    $("chatBox").classList.remove("hidden");$("startChatBtn").classList.add("hidden");
  }catch(err){setMsg("chatMessage","Sohbet başlatılamadı: "+err.message,true)}
};
$("chatForm").addEventListener("submit",async e=>{e.preventDefault();const body=$("chatInput").value.trim();if(!body||!activeChatId)return;try{await addDoc(collection(db,"chats",activeChatId,"messages"),{uid:currentUser.uid,email:currentUser.email,text:body,createdAt:serverTimestamp()});$("chatInput").value="";await updateDoc(doc(db,"chats",activeChatId),{updatedAt:serverTimestamp()})}catch(err){setMsg("chatMessage","Mesaj gönderilemedi: "+err.message,true)}});
$("adminChatForm").addEventListener("submit",async e=>{e.preventDefault();const body=$("adminChatInput").value.trim();if(!body||!selectedAdminChatId)return;try{await addDoc(collection(db,"chats",selectedAdminChatId,"messages"),{uid:currentUser.uid,email:currentUser.email,text:body,createdAt:serverTimestamp()});$("adminChatInput").value="";await updateDoc(doc(db,"chats",selectedAdminChatId),{updatedAt:serverTimestamp()})}catch(err){alert("Yanıt gönderilemedi: "+err.message)}});
$("createSiteForm").addEventListener("submit",async e=>{e.preventDefault();try{const name=$("newSiteName").value.trim();if(!name)return;await addDoc(collection(db,"sites"),{name,active:true,createdAt:serverTimestamp()});$("newSiteName").value="";setMsg("siteMessage","Yeni site eklendi.")}catch(err){setMsg("siteMessage","Site eklenemedi: "+err.message,true)}});

function noticeSelectedSites(){return [...document.querySelectorAll('input[name="noticeSite"]:checked')].map(x=>x.value);}
function watchNoticeStatuses(){
 const root=$("noticeStatusList");if(!root||!isAdmin)return;
 const ids=["matematiksite","orvex","hakosupport","octopus-aquaworld"];
 ids.forEach(siteId=>{const stop=onSnapshot(doc(db,"siteNotices",siteId),snap=>{
   const old=root.querySelector('[data-notice-site="'+siteId+'"]');if(old)old.remove();
   const card=document.createElement("article");card.className="ticket";card.dataset.noticeSite=siteId;
   const data=snap.exists()?snap.data():null;
   const names={matematiksite:"Matematik Macerası",orvex:"ORVEX",hakosupport:"HakoSupport","octopus-aquaworld":"OCTOPUS AquaWorld"};
   const h=document.createElement("h3");h.textContent=names[siteId];
   const p=document.createElement("p");p.className="muted";
   if(data?.active){p.textContent=(data.title||"Duyuru")+" · "+(data.type||"").toUpperCase()+" · "+(data.startsAt?.toDate?.().toLocaleString("tr-TR")||"")+" – "+(data.endsAt?.toDate?.().toLocaleString("tr-TR")||"");}
   else p.textContent="Şu anda etkin bir ekran yok.";
   card.append(h,p);root.append(card);
 },err=>{root.textContent="Duyuru durumu okunamadı: "+err.message;});stops.push(stop);});
}
$("noticeControlForm")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!isAdmin)return;
 const sites=noticeSelectedSites(),type=$("noticeType").value,title=$("noticeTitle").value.trim(),message=$("noticeMessage").value.trim();
 const startsAt=new Date($("noticeStart").value),endsAt=new Date($("noticeEnd").value);
 if(!sites.length){setMsg("noticeControlMessage","En az bir site seç.",true);return;}
 if(!title||!message||!Number.isFinite(startsAt.getTime())||!Number.isFinite(endsAt.getTime())||endsAt<=startsAt){setMsg("noticeControlMessage","Başlık, mesaj ve geçerli bir zaman aralığı gir. Bitiş başlangıçtan sonra olmalı.",true);return;}
 try{
  await currentUser.getIdToken(true);
  await Promise.all(sites.map(siteId=>setDoc(doc(db,"siteNotices",siteId),{active:true,siteId,type,title,message,startsAt,endsAt,updatedAt:serverTimestamp(),updatedBy:currentUser.uid})));
  setMsg("noticeControlMessage","Duyuru seçilen sitelerde zamanlandı/yayına alındı.");
 }catch(err){setMsg("noticeControlMessage","Kaydedilemedi: "+err.message,true);}
});
$("noticeDisableSelected")?.addEventListener("click",async()=>{
 if(!isAdmin)return;const sites=noticeSelectedSites();if(!sites.length){setMsg("noticeControlMessage","Kapatmak için en az bir site seç.",true);return;}
 try{await currentUser.getIdToken(true);await Promise.all(sites.map(siteId=>setDoc(doc(db,"siteNotices",siteId),{siteId,active:false,updatedAt:serverTimestamp(),updatedBy:currentUser.uid},{merge:true})));setMsg("noticeControlMessage","Seçili sitelerde ekran kapatıldı.");}
 catch(err){setMsg("noticeControlMessage","Kapatılamadı: "+err.message,true);}
});

$("errorCodeForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!isAdmin)return;
  const code=$("errorCodeId").value.trim().toUpperCase();
  const title=$("errorCodeTitle").value.trim();
  const description=$("errorCodeDescription").value.trim();
  const solution=$("errorCodeSolution").value.trim();
  if(!/^[A-Z0-9:_-]{3,40}$/.test(code)){setMsg("errorCodeMessage","Kod 3-40 karakter olmalı ve yalnızca A-Z, 0-9, :, _ veya - içermeli.",true);return;}
  try{
    await setDoc(doc(db,"errorCodes",code),{title,description,solution,active:true,updatedAt:serverTimestamp(),updatedBy:currentUser.uid},{merge:true});
    $("errorCodeForm").reset();setMsg("errorCodeMessage",code+" kaydedildi.");
  }catch(err){setMsg("errorCodeMessage","Hata kodu kaydedilemedi: "+err.message,true);}
});

onAuthStateChanged(auth,async user=>{
  window.dispatchEvent(new CustomEvent("hako-support-auth-state", { detail: { email: user?.email || "", emailVerified: user?.emailVerified === true } }));
  stopAll();currentUser=user;profile=null;isAdmin=false;
  $("authView").classList.toggle("hidden",!!user);$("userbar").classList.toggle("hidden",!user);
  $("appView").classList.add("hidden");$("pendingView").classList.add("hidden");$("adminPanel").classList.add("hidden");
  if(!user){$("userEmail").textContent="";activeChatId=null;selectedAdminChatId=null;return}
  $("userEmail").textContent=user.email;
  updateVerificationCooldown();
  // Oturum açılmışsa Firestore yanıtı beklenirken boş ekran bırakma.
  $("pendingView").classList.remove("hidden");
  $("pendingText").textContent="Hesap durumun kontrol ediliyor...";
  // Doğrulanmamış hesaplar, yönetici onayından bağımsız olarak uygulamaya alınmaz.
  if(!user.emailVerified){
    $("pendingText").textContent="E-posta adresin henüz doğrulanmadı. Yeni bağlantı göndermek için aşağıdaki butonu kullanabilirsin.";
    return;
  }
  // Ana yönetici, yalnızca bu e-posta ile oturum açıp e-postasını doğruladığında otomatik tanınır.
  isAdmin=(user.email||"").toLowerCase()===OWNER_EMAIL && user.emailVerified===true;
  if(isAdmin){showApprovedApp();return}
  const unsub=onSnapshot(doc(db,"users",user.uid),snap=>{
    if(!snap.exists()){$("appView").classList.add("hidden");$("pendingView").classList.remove("hidden");$("pendingText").textContent="Hesap kaydın henüz tamamlanmadı. Lütfen yöneticiyle iletişime geç.";return}
    profile=snap.data();
    if(profile.status==="banned"){$("appView").classList.add("hidden");$("pendingView").classList.remove("hidden");$("pendingText").textContent="HakoSupport hesabın yönetici tarafından engellendi. İtiraz için destek ekibiyle iletişime geç.";return;}
    if(profile.status!=="approved"){$("appView").classList.add("hidden");$("pendingView").classList.remove("hidden");$("pendingText").textContent="Başvurun yönetici onayı bekliyor. Onaylandığında bu sayfayı yenilemen yeterli.";return}
    $("pendingView").classList.add("hidden");showApprovedApp();watchUserTickets();watchBugReports(false);
  },err=>{$("pendingView").classList.remove("hidden");$("pendingText").textContent="Hesap bilgisi okunamadı: "+err.message});stops.push(unsub);
});
function showApprovedApp(){$("pendingView").classList.add("hidden");$("appView").classList.remove("hidden");$("adminPanel").classList.toggle("hidden",!isAdmin);if(isAdmin){watchAdminData();watchBugReports(false)}}
function watchUserTickets(){const root=$("myTickets");const q=query(collection(db,"tickets"),where("uid","==",currentUser.uid),orderBy("createdAt","desc"));stops.push(onSnapshot(q,s=>{root.innerHTML=s.empty?'<p class="muted">Henüz destek talebin yok.</p>':"";s.forEach(d=>root.append(ticketCard(d.id,d.data(),false)));},err=>{root.textContent="HAKO-2002 · Destek talepleri yüklenemedi: "+err.message;}));}
function watchAdminData(){watchNoticeStatuses();watchAquaWorldReports();watchAdminTickets();watchAdminChats();watchPendingUsers();watchHelpyQuotaUsers();watchHelpyQuotaRequests();watchSites();watchErrorCodes();watchBugReports(true);}

function watchAquaWorldReports(){
 const root=$("aquaWorldReports");if(!root||!isAdmin)return;
 const q=query(collection(db,"aquaWorldReports"),orderBy("createdAt","desc"));
 stops.push(onSnapshot(q,s=>{
  root.innerHTML="";
  if(s.empty){root.innerHTML='<p class="muted">Henüz AquaWorld hata raporu yok.</p>';return;}
  s.forEach(d=>{const x=d.data(),card=document.createElement("article");card.className="ticket";
   const h=document.createElement("h3");h.textContent=(x.errorCode||"KODSUZ")+" · "+(x.title||"Teknik hata");
   const meta=document.createElement("p");meta.className="muted";meta.textContent=(x.email||x.uid||"Oyuncu")+" · "+(x.createdAt?.toDate?.().toLocaleString("tr-TR")||"Tarih bekleniyor")+" · "+(x.status||"review");const device=document.createElement("p");device.className="muted";device.textContent=deviceSummary(x.deviceInfo);
   const desc=document.createElement("p");desc.textContent=x.description||"Analiz yok.";
   const pre=document.createElement("pre");pre.textContent=x.stack||"Stack trace sağlanmadı.";pre.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;background:#101c30;color:#dce8ff;padding:10px;border-radius:8px";
   card.append(h,meta,device,desc,pre);appendBanButton(card,x.uid,x.email);root.append(card);
  });
 },err=>{root.textContent="AquaWorld raporları okunamadı: "+err.message}));
}

function watchAdminTickets(){const root=$("allTickets");const q=query(collection(db,"tickets"),orderBy("createdAt","desc"));stops.push(onSnapshot(q,s=>{root.innerHTML=s.empty?'<p class="muted">Henüz talep yok.</p>':"";s.forEach(d=>root.append(ticketCard(d.id,d.data(),true)));},err=>{root.textContent="Destek talepleri yüklenemedi: "+err.message;}));}
function ticketCard(id,t,admin){
 const el=document.createElement("article");el.className="ticket ticket-compact";
 const top=document.createElement("div");top.className="ticket-top";
 const title=document.createElement("div"),h=document.createElement("h3");h.textContent=t.subject||"Destek talebi";title.append(h);
 const meta=document.createElement("div");meta.className="muted";meta.textContent=(t.category||"Destek")+(admin?" · "+(t.email||"")+" · "+(t.siteId||""):"");title.append(meta);
 const status=document.createElement("span");status.className="status"+(t.status==="closed"?" closed":"");status.textContent=t.status==="closed"?"Kapalı":"Açık";top.append(title,status);el.append(top);
 const details=document.createElement("div");details.className="ticket-details";details.hidden=true;
 const detailBtn=document.createElement("button");detailBtn.type="button";detailBtn.className="btn secondary ticket-detail-toggle";detailBtn.textContent="Ayrıntılı bilgi";detailBtn.setAttribute("aria-expanded","false");
 detailBtn.onclick=()=>{details.hidden=!details.hidden;detailBtn.textContent=details.hidden?"Ayrıntılı bilgi":"Ayrıntıları gizle";detailBtn.setAttribute("aria-expanded",String(!details.hidden));};
 const p=document.createElement("p");p.textContent=t.description||"Açıklama bulunmuyor.";details.append(p);
 if(t.status==="closed"){const short=document.createElement("p");short.className="ticket-closure-summary";short.textContent="Kapatıldı · "+(t.closeReason||"Yönetici tarafından kapatıldı.");el.append(short);const feedback=document.createElement("div");feedback.className="ticket-closure-feedback";const label=document.createElement("b");label.textContent="Talep kapatıldı — yönetici geri bildirimi";const reason=document.createElement("p");reason.textContent=t.closeReason||"Bu talep yönetici tarafından kapatıldı. Ayrıntılı bilgi için destek ekibiyle iletişime geç.";feedback.append(label,reason);details.append(feedback);}
 if(admin){const device=document.createElement("p");device.className="muted";device.textContent=deviceSummary(t.deviceInfo);details.append(device);}
 const ticketAttachments=t.attachments?.length?t.attachments:(t.attachmentPath?[{path:t.attachmentPath,type:t.attachmentType,name:"Ekli görsel"}]:[]);
 ticketAttachments.forEach(file=>{const link=document.createElement("a");link.className="btn secondary";link.textContent="📎 "+(file.name||"Ekli dosya")+" yükleniyor…";link.target="_blank";link.rel="noopener";link.hidden=true;const preview=document.createElement("img");preview.alt="Destek talebi eki";preview.loading="lazy";preview.style.cssText="display:block;max-width:220px;max-height:180px;border-radius:10px;margin:8px 0";if((file.type||"").startsWith("image/"))details.append(preview);details.append(link);(async()=>{try{let worker=String(window.MMStorageWorkerUrl||"");while(worker.endsWith("/"))worker=worker.slice(0,-1);if(!worker)throw Error("Worker adresi ayarlı değil.");const token=await currentUser.getIdToken();const response=await fetch(worker+"/v1/support-media-url",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({ticketId:id,path:file.path})});const data=await response.json().catch(()=>({}));if(!response.ok||!data.url)throw Error(data.error||"Dosya açılamadı.");if((file.type||"").startsWith("image/"))preview.src=data.url;link.href=data.url;link.textContent="📎 "+(file.name||"Ekli dosyayı aç");link.hidden=false;}catch(err){link.hidden=false;link.textContent="Ek açılamadı: "+err.message;link.removeAttribute("href");}})();});
 el.append(detailBtn,details);
 if(admin){const row=document.createElement("div");row.className="ticket-admin-actions";const close=document.createElement("button");close.className="btn secondary";close.textContent=t.status==="closed"?"Yeniden aç":"Talebi kapat";close.onclick=async()=>{if(t.status==="closed"){await updateDoc(doc(db,"tickets",id),{status:"open",closeReason:"",closedAt:null,closeFeedbackSent:false,updatedAt:serverTimestamp()});return;}const reason=prompt("Kullanıcıya gönderilecek kapatma nedenini yaz (en az 8 karakter):");if(reason===null)return;if(reason.trim().length<8){alert("Kapatma nedeni en az 8 karakter olmalı.");return;}close.disabled=true;try{await updateDoc(doc(db,"tickets",id),{status:"closed",closeReason:reason.trim().slice(0,600),closedAt:serverTimestamp(),closeFeedbackSent:true,updatedAt:serverTimestamp()});}catch(err){alert("Talep kapatılamadı: "+err.message);}finally{close.disabled=false;}};const mail=document.createElement("button");mail.className="btn primary";mail.textContent="E-posta yanıtı hazırla";mail.onclick=()=>{location.href=`mailto:${encodeURIComponent(t.email||"")}?subject=${encodeURIComponent("HAKO Destek: "+t.subject)}&body=${encodeURIComponent("Merhaba,\\n\\nDestek talebin hakkında:\\n\\n\\nHAKO Destek")}`};appendBanButton(row,t.uid,t.email);row.append(mail,close);el.append(row);}
 return el;
}
function watchBugReports(admin){
 const q=admin?collection(db,"bugReports"):query(collection(db,"bugReports"),where("status","==","published"));
 stops.push(onSnapshot(q,s=>{
  const docs=s.docs.map(d=>({id:d.id,...d.data()}));
  if(admin){
   const root=$("adminBugReports");if(!root)return;root.innerHTML="";
   const pending=docs.filter(x=>x.status==="review").sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
   if(!pending.length)root.innerHTML='<p class="muted">İncelenecek hata bildirimi yok.</p>';
   pending.forEach(x=>{
    const card=document.createElement("article");card.className="ticket";
    const h=document.createElement("h3");h.textContent=x.title;
    const meta=document.createElement("p");meta.className="muted";meta.textContent="Gönderen: "+(x.submitterEmail||"Kullanıcı")+" · "+(x.errorCode||"Kod yok");const device=document.createElement("p");device.className="muted";device.textContent=deviceSummary(x.deviceInfo);
    const desc=document.createElement("p");desc.textContent=x.description;
    const level=document.createElement("select");level.innerHTML='<option value="critical">1 · Ciddi açık</option><option value="normal">2 · Normal açık</option><option value="safe">3 · Risksiz açık</option>';
    const reward=document.createElement("input");reward.type="number";reward.min="0";reward.max="100000";reward.step="1";reward.value="0";reward.placeholder="Altın ödülü";
    const summary=document.createElement("textarea");summary.maxLength=500;summary.rows=3;summary.placeholder="Yayınlanacak güvenli özet (istismar adımı veya gizli ayrıntı yazma)";
    const publish=document.createElement("button");publish.className="btn primary";publish.textContent="Ödülü ver ve yayınla";
    publish.onclick=async()=>{const amount=Number(reward.value);if(!Number.isSafeInteger(amount)||amount<0||amount>100000||!summary.value.trim()){alert("Geçerli altın miktarı ve güvenli yayın özeti gir.");return;}publish.disabled=true;try{await publishBugReportCall({reportId:x.id,level:level.value,rewardCoins:amount,publicSummary:summary.value.trim()});}catch(err){alert("Yayınlama başarısız: "+err.message);}finally{publish.disabled=false;}};
    card.append(h,meta,device,desc,level,reward,summary,publish);appendBanButton(card,x.submittedBy,x.submitterEmail);root.append(card);
   });
  }else{
   const root=$("publishedBugReports");if(!root)return;root.innerHTML="";
   docs.filter(x=>x.status==="published").sort((a,b)=>(b.publishedAt?.toMillis?.()||0)-(a.publishedAt?.toMillis?.()||0)).forEach(x=>{
    const card=document.createElement("article");card.className="ticket";
    const h=document.createElement("h3");h.textContent=x.title;
    const names={critical:"1 · Ciddi açık",normal:"2 · Normal açık",safe:"3 · Risksiz açık"};
    const meta=document.createElement("p");meta.className="muted";meta.textContent=(names[x.level]||"İncelendi")+" · Ödül: "+(Number(x.rewardCoins)||0)+" altın";
    const p=document.createElement("p");p.textContent=x.publicSummary||"";
    card.append(h,meta,p);root.append(card);
   });
   if(!root.children.length)root.innerHTML='<p class="muted">Henüz yayınlanmış hata bildirimi yok.</p>';
  }
 },err=>{const root=$(admin?"adminBugReports":"publishedBugReports");if(root)root.textContent="Bildirimler yüklenemedi: "+err.message;}));
}

function watchHelpyQuotaRequests(){
  const q=query(collection(db,"helpyQuotaRequests"),orderBy("createdAt","desc"));
  stops.push(onSnapshot(q,s=>{
    const root=$("helpyQuotaRequests");
    if(!root)return;
    root.innerHTML="";
    const pending=s.docs.filter(d=>d.data().status==="pending");
    if(!pending.length){root.innerHTML='<p class="muted">Bekleyen kota talebi yok.</p>';return;}
    pending.forEach(d=>{
      const x=d.data(),card=document.createElement("article");card.className="ticket";
      const h=document.createElement("h3");h.textContent=x.email||"Kullanıcı";
      const meta=document.createElement("p");meta.className="muted";
      meta.textContent="Talep: "+d.id+" · "+(x.createdAt?.toDate?.().toLocaleString("tr-TR")||"Tarih bekleniyor");
      const reason=document.createElement("p");reason.textContent=x.reason||"Açıklama yok.";const device=document.createElement("p");device.className="muted";device.textContent=deviceSummary(x.deviceInfo);
      const amount=document.createElement("input");amount.type="number";amount.min="1";amount.max="5000";amount.step="1";amount.value="25";amount.setAttribute("aria-label","Verilecek ek mesaj hakkı");
      const note=document.createElement("input");note.type="text";note.maxLength=300;note.placeholder="Yönetici notu (isteğe bağlı)";
      const row=document.createElement("div");row.style.display="flex";row.style.gap="8px";row.style.flexWrap="wrap";
      const approve=document.createElement("button");approve.className="btn primary";approve.textContent="Onayla ve hak ver";
      approve.onclick=async()=>{
        const value=Number(amount.value);
        if(!Number.isSafeInteger(value)||value<1||value>5000){alert("1-5000 arasında geçerli bir hak miktarı gir.");return;}
        approve.disabled=true;
        try{await reviewHelpyQuotaRequestCall({requestId:d.id,decision:"approved",amount:value,adminNote:note.value.trim()});}
        catch(err){alert("Kota talebi onaylanamadı: "+err.message);approve.disabled=false;}
      };
      const reject=document.createElement("button");reject.className="btn secondary";reject.textContent="Reddet";
      reject.onclick=async()=>{
        if(!confirm("Bu kota talebini reddetmek istiyor musun?"))return;
        reject.disabled=true;
        try{await reviewHelpyQuotaRequestCall({requestId:d.id,decision:"rejected",amount:0,adminNote:note.value.trim()});}
        catch(err){alert("Kota talebi reddedilemedi: "+err.message);reject.disabled=false;}
      };
      appendBanButton(row,x.uid,x.email);row.append(approve,reject);card.append(h,meta,reason,device,amount,note,row);root.append(card);
    });
  },err=>{const root=$("helpyQuotaRequests");if(root)root.textContent="Kota talepleri yüklenemedi: "+err.message;}));
}

function watchHelpyQuotaUsers(){
  const root=$("helpyQuotaUsers");
  if(!root)return;
  const userQuery=query(collection(db,"users"),where("status","==","approved"));
  const quotaStops=new Map(),users=new Map(),quotas=new Map(),quotaErrors=new Map();
  const render=()=>{
    root.innerHTML="";
    const rows=[...users.entries()].map(([uid,u])=>{
      const q=quotas.get(uid)||{};
      const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
      const used=q.day===today?Math.max(0,Number(q.used)||0):0;
      const daily=Math.max(0,50-used),bonus=Math.max(0,Number(q.bonusRemaining)||0);
      return {uid,email:u.email||"E-postasız kullanıcı",deviceInfo:u.deviceInfo,daily,bonus,total:daily+bonus,error:quotaErrors.get(uid)};
    }).sort((a,b)=>a.email.localeCompare(b.email,"tr"));
    if(!rows.length){root.innerHTML='<p class="muted">Onaylı kullanıcı bulunmuyor.</p>';return;}
    rows.forEach(x=>{
      const card=document.createElement("article");card.className="ticket";
      const h=document.createElement("h3");h.textContent=x.email;
      const p=document.createElement("p");p.textContent=x.error?"Kota okunamadı: "+x.error:"Günlük kalan: "+x.daily+"/50 · Ek hak: "+x.bonus+" · Toplam kalan: "+x.total;
      const device=document.createElement("p");device.className="muted";device.textContent=deviceSummary(x.deviceInfo);appendBanButton(card,x.uid,x.email);card.append(h,p,device);root.append(card);
    });
  };
  const stopUsers=onSnapshot(userQuery,snap=>{
    const active=new Set(snap.docs.map(d=>d.id));
    for(const [uid,stop] of quotaStops){if(!active.has(uid)){stop();quotaStops.delete(uid);users.delete(uid);quotas.delete(uid);quotaErrors.delete(uid);}}
    snap.docs.forEach(d=>{
      users.set(d.id,d.data());
      if(!quotaStops.has(d.id)){
        const stop=onSnapshot(doc(db,"helpyQuotas",d.id),qSnap=>{quotas.set(d.id,qSnap.exists()?qSnap.data():{});quotaErrors.delete(d.id);render();},err=>{quotaErrors.set(d.id,err.message);render();});
        quotaStops.set(d.id,stop);
      }
    });
    render();
  },err=>{root.textContent="Kullanıcı kotaları yüklenemedi: "+err.message;});
  stops.push(()=>{stopUsers();for(const stop of quotaStops.values())stop();quotaStops.clear();});
}
function watchPendingUsers(){const root=$("pendingUsers");const q=query(collection(db,"users"),where("status","==","pending"));stops.push(onSnapshot(q,s=>{root.innerHTML=s.empty?'<p class="muted">Bekleyen başvuru yok.</p>':"";s.forEach(d=>{const u=d.data(),card=document.createElement("article");card.className="ticket";const h=document.createElement("h3");h.textContent=u.email;const p=document.createElement("p");p.textContent="Bağlı proje: "+(u.siteId==="matematiksite"?"MatematikSİTE":u.siteId==="hakosupport"?"Yalnızca HakoSupport":"Belirtilmedi");const device=document.createElement("p");device.className="muted";device.textContent=deviceSummary(u.deviceInfo);const b=document.createElement("button");b.className="btn primary";b.textContent="Başvuruyu onayla";b.onclick=async()=>{try{await updateDoc(doc(db,"users",d.id),{status:"approved",approvedAt:serverTimestamp(),approvedBy:currentUser.uid})}catch(e){alert("Onaylanamadı: "+e.message)}};const actions=document.createElement("div");actions.style.display="flex";actions.style.gap="8px";actions.style.flexWrap="wrap";actions.append(b);appendBanButton(actions,d.id,u.email);card.append(h,p,device,actions);root.append(card)});},err=>{root.textContent="Başvurular yüklenemedi: "+err.message;}));}
function watchErrorCodes(){
  const q=query(collection(db,"errorCodes"),orderBy("updatedAt","desc"));
  stops.push(onSnapshot(q,s=>{
    const root=$("errorCodeList");
    root.innerHTML=s.empty?'<p class="muted">Henüz hata kodu eklenmedi.</p>':"";
    s.forEach(d=>{
      const x=d.data(),card=document.createElement("article");card.className="ticket";
      const h=document.createElement("h3");h.textContent=d.id+" · "+(x.title||"Başlıksız");
      const p=document.createElement("p");p.textContent=(x.description||"")+"\\n\\nÇözüm: "+(x.solution||"");
      const row=document.createElement("div");row.style.display="flex";row.style.gap="8px";row.style.flexWrap="wrap";
      const toggle=document.createElement("button");toggle.className="btn secondary";toggle.textContent=x.active===false?"Etkinleştir":"Devre dışı bırak";
      toggle.onclick=()=>updateDoc(doc(db,"errorCodes",d.id),{active:x.active===false,updatedAt:serverTimestamp(),updatedBy:currentUser.uid});
      const edit=document.createElement("button");edit.className="btn secondary";edit.textContent="Düzenle";
      edit.onclick=()=>{
        $("errorCodeId").value=d.id;$("errorCodeTitle").value=x.title||"";
        $("errorCodeDescription").value=x.description||"";$("errorCodeSolution").value=x.solution||"";
        $("errorCodeId").focus();
      };
      const remove=document.createElement("button");remove.className="btn secondary";remove.textContent="Sil";
      remove.onclick=async()=>{
        if(!confirm(d.id+" hata kodunu silmek istiyor musun?"))return;
        try{await deleteDoc(doc(db,"errorCodes",d.id));}
        catch(err){setMsg("errorCodeMessage","Silinemedi: "+err.message,true);}
      };
      row.append(toggle,edit,remove);card.append(h,p,row);root.append(card);
    });
  },err=>setMsg("errorCodeMessage","HAKO-2003 · Hata kodları yüklenemedi: "+err.message,true)));
}
function watchSites(){const root=$("siteList");const q=query(collection(db,"sites"),orderBy("createdAt","desc"));stops.push(onSnapshot(q,s=>{root.innerHTML=DEFAULT_SITES.map(site=>`<div class="ticket"><b>${site.name}</b><p>Yerleşik site · Aktif</p></div>`).join("");s.forEach(d=>{const x=d.data(),card=document.createElement("article");card.className="ticket";const h=document.createElement("h3");h.textContent=x.name;const b=document.createElement("button");b.className="btn secondary";b.textContent=x.active===false?"Siteyi etkinleştir":"Siteyi devre dışı bırak";b.onclick=()=>updateDoc(doc(db,"sites",d.id),{active:x.active===false});card.append(h,b);root.append(card)});},err=>{root.textContent="Site listesi yüklenemedi: "+err.message;}));}
function watchAdminChats(){const root=$("allChats");const q=query(collection(db,"chats"),orderBy("updatedAt","desc"));stops.push(onSnapshot(q,s=>{root.innerHTML=s.empty?'<p class="muted">Henüz canlı sohbet yok.</p>':"";s.forEach(d=>{const c=d.data(),card=document.createElement("article");card.className="ticket";const open=document.createElement("button");open.className="btn secondary";open.textContent="Sohbeti aç";open.onclick=()=>{selectedAdminChatId=d.id;watchAdminMessages(d.id)};const h=document.createElement("h3");h.textContent=c.email||"Kullanıcı";const p=document.createElement("p");p.textContent=(c.siteId||"")+" · "+d.id.slice(0,8);const device=document.createElement("p");device.className="muted";device.textContent=deviceSummary(c.deviceInfo);card.append(h,p,device,open);appendBanButton(card,c.uid,c.email);root.append(card)});},err=>{root.textContent="Canlı sohbetler yüklenemedi: "+err.message;}));}
function watchAdminMessages(id){if(window.adminMessageStop)window.adminMessageStop();const q=query(collection(db,"chats",id,"messages"),orderBy("createdAt","asc"));window.adminMessageStop=onSnapshot(q,s=>{const root=$("adminChatMessages");root.innerHTML="";s.forEach(d=>{const m=d.data(),b=document.createElement("div");b.className="bubble"+(m.uid===currentUser.uid?" mine":"");b.textContent=m.text;root.append(b)});root.scrollTop=root.scrollHeight})}
function watchUserMessages(){if(window.userMessageStop)window.userMessageStop();const q=query(collection(db,"chats",activeChatId,"messages"),orderBy("createdAt","asc"));window.userMessageStop=onSnapshot(q,s=>{const root=$("chatMessages");root.innerHTML="";s.forEach(d=>{const m=d.data(),b=document.createElement("div");b.className="bubble"+(m.uid===currentUser.uid?" mine":"");b.textContent=m.text;root.append(b)});root.scrollTop=root.scrollHeight})}
