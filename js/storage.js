// storage.js — brouillon persistant (localStorage)
// Chargé par yce_form_filler.html ; scripts classiques partageant la portée globale.
"use strict";
// -------------------- brouillon persistant (localStorage) --------------------
const DRAFT_KEY="yce_form_draft_"+YEAR;
// le brouillon contient des données personnelles (santé, pièce d'identité, signatures) :
// il est effacé après 30 jours sans modification
const DRAFT_MAX_DAYS=30;
let DRAFT_INFO="";
let saveTimer=null;
let CLEARING=false; // « Clear form » en cours : plus aucun enregistrement jusqu'au rechargement
// problèmes d'enregistrement en cours, affichés tant qu'ils durent (la barre de statut, elle, est vite remplacée)
const SAVE_WARN={};
function saveWarn(key,msg){
  if(msg)SAVE_WARN[key]=msg;else delete SAVE_WARN[key];
  const el=document.getElementById("save-warn");if(!el)return;
  const txt=Object.keys(SAVE_WARN).map(function(k){return "\u26a0 "+SAVE_WARN[k];}).join("\n");
  if(el.textContent!==txt)el.textContent=txt;
  el.hidden=!txt;
}
function saveDraft(){
  if(SIGN_MODE||CLEARING)return;
  const payFits=!PAY.dataUrl||PAY.dataUrl.length<2500000;
  try{
    const v={},t={};
    SECTIONS.forEach(function(sec){sec.fields.forEach(function(f){
      if(f.xgroup)return;
      const el=document.getElementById("f-"+f.ref);if(!el)return;
      v[f.ref]=el.value;t[f.ref]=el.dataset.tpl||"";
    });});
    const sg={};
    Object.keys(SIGS).forEach(function(k){if(SIGS[k].ink){sg[k]=SIGS[k].cv.toDataURL("image/png");saveWarn("sig-"+k,"");}});
    const au={};
    ["G20","G22"].forEach(function(r){const el=document.getElementById("f-"+r);
      if(el&&el.dataset.auto==="1")au[r]=1;});
    localStorage.setItem(DRAFT_KEY,JSON.stringify({ts:Date.now(),v:v,x:XSTATE,t:t,s:sg,a:au,p:PHOTO.dataUrl?{d:PHOTO.dataUrl,w:PHOTO.w,h:PHOTO.h}:null,cm:COMMIT.agreed?{d:COMMIT.date}:null,pay:(PAY.dataUrl&&payFits)?{d:PAY.dataUrl,n:PAY.name,e:PAY.ext}:null,idl:IDLATER}));
    saveWarn("text","");
    saveWarn("pay",payFits?"":"The payment proof is too big to be kept in this browser: add it again if you reload the page.");
  }catch(e){
    saveWarn("text","Your latest changes are not being saved in this browser (storage full or blocked). Generate the file before you close this page.");
  }
  saveFile("id",IDDOC);saveFile("letter",LETTER);
}
// pièces jointes volumineuses (scan du passeport, lettre) : IndexedDB, car localStorage est limité à ~5 Mo.
// Même durée de vie que le brouillon (30 jours) ; 🗑 Clear form les efface.
const FILE_KEYS={id:DRAFT_KEY+":id",letter:DRAFT_KEY+":letter"};
let FILES_READY=false;
const FILES_SAVED={id:null,letter:null}; // dernière version enregistrée : {n:nom,d:contenu} ; null = inconnue
const FILE_NAMES={id:"ID document scan",letter:"host-family letter"};
// IndexedDB absent ou interdit (sa simple lecture peut lever une erreur) : promesse rejetée, comme tout autre échec
function filesOp(mode,fn){
  return new Promise(function(resolve,reject){
    if(typeof indexedDB==="undefined"){reject(new Error("no indexedDB"));return;}
    const rq=indexedDB.open("yce_form_files",1);
    rq.onupgradeneeded=function(){rq.result.createObjectStore("files");};
    rq.onerror=function(){reject(rq.error);};
    rq.onsuccess=function(){
      const db=rq.result,tx=db.transaction("files",mode);
      tx.oncomplete=function(){db.close();resolve(out&&out.result);};
      tx.onerror=tx.onabort=function(){db.close();reject(tx.error);};
      let out;
      try{out=fn(tx.objectStore("files"));}catch(e){reject(e);tx.abort();}
    };
  });
}
function saveFile(kind,obj){
  if(!FILES_READY||CLEARING||SIGN_MODE)return;
  // comparaison du contenu lui-même : une pièce remplacée peut avoir le même nom et la même taille
  const now={n:obj.dataUrl?obj.name:"",d:obj.dataUrl||""},was=FILES_SAVED[kind];
  if(was&&was.n===now.n&&was.d===now.d)return;
  FILES_SAVED[kind]=now;
  filesOp("readwrite",function(st){
    if(now.d)st.put({ts:Date.now(),d:now.d,n:now.n,e:obj.ext},FILE_KEYS[kind]);
    else st.delete(FILE_KEYS[kind]);
  }).then(function(){
    if(FILES_SAVED[kind]!==now)return;
    saveWarn(kind,"");if(now.d)saveWarn("old-"+kind,"");
  },function(){
    if(FILES_SAVED[kind]!==now)return; // une version plus récente est déjà en cours d'enregistrement
    FILES_SAVED[kind]=null;            // nouvel essai à la prochaine modification
    if(now.d){
      saveWarn(kind,"The "+FILE_NAMES[kind]+" could not be saved in this browser: add it again if you reload the page.");
      // l'ancienne version ne doit pas revenir à la place de la nouvelle
      filesOp("readwrite",function(st){st.delete(FILE_KEYS[kind]);}).catch(function(){});
    }else if(was&&was.d)saveWarn(kind,"The "+FILE_NAMES[kind]+" you removed could not be erased from this browser.");
  });
}
function restoreFiles(hasDraft){
  const done=function(){FILES_READY=true;};
  if(SIGN_MODE){done();return;}
  const expired=function(r){return !r||!r.ts||Date.now()-r.ts>DRAFT_MAX_DAYS*86400000;};
  filesOp("readwrite",function(st){
    const g={id:st.get(FILE_KEYS.id),letter:st.get(FILE_KEYS.letter)};
    // pièces des autres saisons, sans brouillon valide ou trop anciennes : effacées
    const rq=st.openCursor();
    rq.onsuccess=function(){
      const c=rq.result;if(!c)return;
      if(!hasDraft||expired(c.value)||String(c.key).indexOf(DRAFT_KEY+":")!==0)c.delete();
      c.continue();
    };
    return {get result(){return g;}};
  }).then(function(g){
    if(!hasDraft)return;
    [["id",IDDOC,idShow],["letter",LETTER,letterShow]].forEach(function(a){
      const k=a[0],r=g[k].result;
      if(!r||!r.d||a[1].dataUrl)return; // une pièce ajoutée entre-temps n'est pas remplacée par l'ancienne
      if(expired(r)){
        saveWarn("old-"+k,"The "+FILE_NAMES[k]+" was added more than "+DRAFT_MAX_DAYS+" days ago and has been erased from this browser: please add it again.");
        return;
      }
      a[1].dataUrl=r.d;a[1].name=r.n;a[1].ext=r.e;
      FILES_SAVED[k]={n:r.n,d:r.d};
      a[2]();
    });
  }).catch(function(){
    if(!hasDraft){
      // brouillon expiré annoncé comme effacé : ses pièces jointes, elles, n'ont pas pu l'être
      if(DRAFT_INFO)saveWarn("restore","An ID scan or letter saved earlier could not be erased from this browser. On a shared computer, erase the data of this site in the browser settings.");
      return;
    }
    saveWarn("restore","The ID scan and letter saved in this browser could not be read. If you had added them, reload the page, or add them again.");
    // contenu inconnu : ne pas l'effacer au prochain enregistrement, il sera peut-être lisible après un rechargement
    ["id","letter"].forEach(function(k){if(!FILES_SAVED[k])FILES_SAVED[k]={n:"",d:""};});
  }).then(function(){done();upd();});
}
function restoreDraft(){
  const had=restoreDraftText();
  restoreFiles(had);
}
function restoreDraftText(){
  // brouillons des autres saisons (clé yce_form_draft_<année>) : jamais relus, donc jamais expirés —
  // ils resteraient indéfiniment sur un ordinateur partagé, scan de passeport compris
  try{
    Object.keys(localStorage).forEach(function(k){
      if(/^yce_form_draft_\d{4}$/.test(k)&&k!==DRAFT_KEY)localStorage.removeItem(k);
    });
  }catch(e){}
  try{
    const d=JSON.parse(localStorage.getItem(DRAFT_KEY)||"null");
    if(!d)return false;
    if(d.ts&&Date.now()-d.ts>DRAFT_MAX_DAYS*86400000){
      localStorage.removeItem(DRAFT_KEY);
      DRAFT_INFO="Your previous draft was older than "+DRAFT_MAX_DAYS+" days and has been erased from this browser.";
      return false;
    }
    DRAFT_INFO="Draft restored from this browser"+(d.ts?" (last saved "+new Date(d.ts).toLocaleDateString("en-GB")+")":"")
      +". On a shared computer, click 🗑 Clear form when you have finished.";
    Object.keys(d.v||{}).forEach(function(ref){
      const el=document.getElementById("f-"+ref);if(!el)return;
      el.value=d.v[ref];
      if(d.t&&d.t[ref]!==undefined)el.dataset.tpl=d.t[ref];
      el.classList.toggle("prefilled",!!el.value&&el.value===(el.dataset.tpl||null));
    });
    Object.keys(d.x||{}).forEach(function(grp){
      const ref=d.x[grp];if(!ref)return;
      const lab=document.querySelector('.xopt[data-grp="'+grp+'"][data-ref="'+ref+'"]');
      if(!lab)return;
      lab.classList.add("on");lab.querySelector("input").checked=true;XSTATE[grp]=ref;
      depShow(grp,lab.textContent.trim()==="Yes");
    });
    Object.keys(d.a||{}).forEach(function(r){
      const el=document.getElementById("f-"+r);if(el)el.dataset.auto="1";
    });
    if(d.p&&d.p.d){PHOTO.dataUrl=d.p.d;PHOTO.w=d.p.w;PHOTO.h=d.p.h;photoShow();}
    if(d.cm&&d.cm.d){COMMIT.agreed=true;COMMIT.date=d.cm.d;commitShow();}
    if(d.pay&&d.pay.d){PAY.dataUrl=d.pay.d;PAY.name=d.pay.n;PAY.ext=d.pay.e;payShow();}
    if(d.idl){IDLATER=true;idShow();}
    Object.keys(d.s||{}).forEach(function(k){
      const st=SIGS[k];if(!st||!d.s[k])return;
      const img=new Image();
      img.onload=function(){st.ctx.drawImage(img,0,0);st.ink=true;upd();};
      img.onerror=function(){saveWarn("sig-"+k,"A signature saved in this browser could not be read: please sign again.");};
      img.src=d.s[k];
    });
    return true;
  }catch(e){
    DRAFT_INFO="";
    saveWarn("draft","Some answers saved in this browser could not be read: please check the whole form.");
    return true; // les pièces jointes, enregistrées à part, restent valables
  }
}
function clearForm(){
  if(!confirm("Erase all entered data and restart with a blank form?"))return;
  // l'enregistrement automatique en attente (300 ms) réécrirait les données juste après l'effacement
  CLEARING=true;clearTimeout(saveTimer);
  let failed=false;
  try{localStorage.removeItem(DRAFT_KEY);}catch(e){failed=true;}
  const files=filesOp("readwrite",function(st){st.clear();});
  files.catch(function(){failed=true;}).then(function(){
    if(failed)alert("Some of the data could not be erased from this browser. Please erase the data of this site in the browser settings, especially on a shared computer.");
    location.reload();
  });
}

// boutons Yes/No (valeur stockée dans un input caché : draft, sync et export inchangés)
