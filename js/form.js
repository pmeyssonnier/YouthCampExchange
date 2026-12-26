// form.js — orchestration : generate() et init() — à charger en dernier
// Chargé par yce_form_filler.html ; scripts classiques partageant la portée globale.
"use strict";
// champs cles controles pour la completude (aligne sur le tracker du coordinateur)
const REQUIRED_FIELDS=[["F16","Family name"],["S16","First name"],["J17","Sex"],["X17","Date of birth"],
["G18","Street"],["G19","Postal code"],["S19","Town"],["G20","Country"],["S20","E-mail"],["S21","Mobile"],
["G22","Nationality"],["X22","Passport/ID no"],["G23","Passport valid until"],["X23","Place of issue"],
["N10","1st country choice"],["AC10","1st camp choice"],["K42","State of health"],
["K49","Health insurance"],["AB49","Policy no"],["M57","Parent name"],["K63","Parent phone"],
["P64","Emergency e-mail"],["F67","Lions club"],["H68","Club chairperson"],["E69","Club e-mail"],
["AB126","Applicant sig date"],["AB128","Parent sig date"]];

// fiche resume du mode signature (president / coordinateur)
function signSummary(){
  const el=document.getElementById("sign-summary");
  if(!el)return;
  const v=function(r){const i=document.getElementById("f-"+r);return i&&i.value?i.value:"\u2014";};
  const sig=function(k){return ((SIGS[k]&&SIGS[k].ink)||(typeof FILE_SIGS!=="undefined"&&FILE_SIGS[k]))?'<span style="color:var(--accent)">\u2714</span>':'<span style="color:var(--red)">\u2716</span>';};
  el.innerHTML='<div class="w6" style="grid-column:span 6">'
    +'<b style="font-size:16px;color:var(--gold2)">'+esc(v("F16"))+' '+esc(v("S16"))+'</b>'
    +' &nbsp;\u00b7&nbsp; born '+esc(v("X17"))+' &nbsp;\u00b7&nbsp; District '+MD+' '+currentDistrict+'<br>'
    +'Club: <b>'+esc(v("F67"))+'</b> &nbsp;\u00b7&nbsp; e-mail: '+esc(v("S20"))+' &nbsp;\u00b7&nbsp; mobile: '+esc(v("S21"))+'<br>'
    +'1st camp choice: <b>'+esc(v("N10"))+'</b> \u2014 '+esc(v("AC10"))+'<br>'
    +(function(){
      if(!SIGN_DISTRICT)return""; // le président signe même un dossier encore incomplet
      const missing=[];
      REQUIRED_FIELDS.forEach(function(rq){
        const i=document.getElementById("f-"+rq[0]);
        if(!i||!i.value)missing.push(rq[1]);
      });
      const pct=Math.round(100*(REQUIRED_FIELDS.length-missing.length)/REQUIRED_FIELDS.length);
      const col=pct===100?"var(--accent)":(pct>=80?"var(--orange)":"var(--red)");
      let out='File completeness: <b style="color:'+col+'">'+pct+"%</b> ("+(REQUIRED_FIELDS.length-missing.length)+"/"+REQUIRED_FIELDS.length+" key fields)";
      if(missing.length)out+='<br><span style="color:var(--orange)">\u26a0 Missing: '+missing.map(esc).join(", ")+"</span>";
      // pi\u00e8ces pr\u00e9sentes dans le ZIP charg\u00e9 (transmises telles quelles)
      const has=function(re){return typeof SIGN_EXTRAS!=="undefined"&&SIGN_EXTRAS.some(function(x){return re.test(x.name);});};
      const it=function(ok,lbl){return (ok?'<b style="color:var(--accent)">\u2714</b>':'<b style="color:var(--red)">\u2716</b>')+' '+lbl;};
      out+='<br>Attachments in the dossier: '
        +[it(has(/commit/i),"Commitment"),it(has(/photo/i),"pass photo"),
          it(has(/payment|proof|paiement/i),"payment proof"),(has(/id_document_to_follow/i)&&!has(/id_document_(?!to_follow)/i)?'<b style="color:var(--orange)">\u23f3</b> passport / ID scan to follow':it(has(/id_document|passport/i),"passport / ID scan")),it(has(/letter|host|famil/i),"host-family letter")].join(" \u00b7 ");
      return out+"<br>";
    })()
    +'Signatures already in the file: applicant '+sig("applicant")+' &nbsp;parent '+sig("parent")+' &nbsp;club '+sig("club")
    +(SIGN_CLUB?(' &nbsp;\u00b7&nbsp; Commitment: '+(COMMIT_FILE.buf?'<span style="color:var(--accent)">loaded \u2014 your signature will be inserted</span>':'<span style="color:var(--orange)">not loaded</span>')):'')
    +'</div>';
}

async function generate(){
  const fam=document.getElementById("f-F16").value.trim();
  const fir=document.getElementById("f-S16").value.trim();
  if(!fam||!fir){setStatus("⚠ Family Name and First Name are required (section II).",true);
    document.getElementById("f-F16").focus();return;}
  if(SIGN_CLUB&&(!SIGS.club||!SIGS.club.ink)){
    setStatus("⚠ Please sign the club representative box before generating.",true);
    return;
  }
  if(SIGN_DISTRICT&&!((SIGS.mdyce&&SIGS.mdyce.ink)||(SIGS.authycec&&SIGS.authycec.ink))){
    setStatus("⚠ Please sign at least one district box (MD/D YCE or authorized chairperson) before generating.",true);
    return;
  }
  const btn=document.getElementById("btn-gen");btn.disabled=true;
  setStatus("Generating…",false);
  try{
    const buf=templateBuf||b64ToBuf(TEMPLATE_B64);
    const entries=await unzip(buf);
    const sheet=entries.find(function(e){return e.name==="xl/worksheets/sheet1.xml";});
    if(!sheet)throw new Error("worksheet not found in template");
    let xml=new TextDecoder().decode(sheet.data);
    const cells=collectValues();
    if(cells.badPhones.length){
      setStatus("⚠ Invalid phone number (use international format, e.g. "+countryCfg().dial+" 470 12 34 56): "+cells.badPhones.join(", "),true);
      btn.disabled=false;return;
    }
    // e-mails mal écrits : on bloque aussi (sauf en mode signature président / district, où le dossier reçu est repris tel quel)
    if(!SIGN_CLUB&&!SIGN_DISTRICT){
      const be=formProblems().filter(function(x){return x.kind==="email";});
      if(be.length){
        setStatus("\u26a0 Invalid e-mail address: "+be.map(function(x){return x.label+" ("+x.why+")";}).join(", ")+" \u2014 click \ud83d\udd0e Check missing fields to fix it.",true);
        missingGo(be[0].si,be[0].target);
        btn.disabled=false;return;
      }
    }
    cells.forEach(function(c){xml=setCell(xml,c.ref,c.value,c.numeric);});
    // date de naissance : vraie date Excel (sinon la cellule calculée « Age on 01/07/… » ne peut pas fonctionner)
    const dobCell=cells.find(function(c){return c.ref==="X17";});
    const stE=entries.find(function(e){return e.name==="xl/styles.xml";});
    const baseS=(xml.match(/<c r="X17"[^>]*? s="(\d+)"/)||[])[1];
    if(dobCell&&/^\d{2}-\d{2}-\d{4}$/.test(dobCell.value)&&stE&&baseS!==undefined){
      const ds=addDateStyle(new TextDecoder().decode(stE.data),+baseS);
      if(ds){stE.data=new TextEncoder().encode(ds.xml);xml=setCellDate(xml,"X17",dmyToSerial(dobCell.value),ds.idx);}
    }
    sheet.data=new TextEncoder().encode(xml);
    // force le recalcul complet à l'ouverture (âge, noms de signatures, pied de page)
    const wbe=entries.find(function(e){return e.name==="xl/workbook.xml";});
    if(wbe){
      let wbx=new TextDecoder().decode(wbe.data);
      if(wbx.indexOf("fullCalcOnLoad")<0){
        if(/<calcPr[^/>]*\/>/.test(wbx))wbx=wbx.replace(/<calcPr([^/>]*)\/>/,'<calcPr$1 fullCalcOnLoad="1"/>');
        else wbx=wbx.replace("</workbook>",'<calcPr fullCalcOnLoad="1"/></workbook>');
        wbe.data=new TextEncoder().encode(wbx);
      }
    }
    addSignatures(entries);
    const blob=await buildZip(entries);
    const safe=function(x){return x.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9_-]+/g,"_");};
    const name="Application_form_"+YEAR+"_"+MD+currentDistrict+"_"+safe(fam)+"_"+safe(fir)+".xlsx";
    // assemble le dossier complet dans une seule archive : une seule pièce jointe à envoyer
    const files=[{name:name,data:new Uint8Array(await blob.arrayBuffer())}];
    if(SIGN_CLUB&&COMMIT_FILE.buf){
      const scb=await signCommitmentFile();
      files.push({name:COMMIT_FILE.name.replace(/\.docx$/i,"")+"_club-signed.docx",data:new Uint8Array(await scb.arrayBuffer())});
    }
    if(COMMIT.agreed){
      const cb=await buildCommitmentDoc(fam,fir);
      files.push({name:"Commitment_to_Reciprocity_"+YEAR+"_"+MD+currentDistrict+"_"+safe(fam)+"_"+safe(fir)+".docx",data:new Uint8Array(await cb.arrayBuffer())});
    }
    if(PHOTO.dataUrl)files.push({name:"Pass_photo_"+YEAR+"_"+MD+currentDistrict+"_"+safe(fam)+"_"+safe(fir)+".jpg",data:dataUrlToBytes(PHOTO.dataUrl)});
    if(PAY.dataUrl)files.push({name:"Payment_proof_"+YEAR+"_"+MD+currentDistrict+"_"+safe(fam)+"_"+safe(fir)+"."+PAY.ext,data:dataUrlToBytes(PAY.dataUrl)});
    if(IDDOC.dataUrl)files.push({name:"ID_document_"+YEAR+"_"+MD+currentDistrict+"_"+safe(fam)+"_"+safe(fir)+"."+IDDOC.ext,data:dataUrlToBytes(IDDOC.dataUrl)});
    else if(IDLATER)files.push({name:"ID_document_TO_FOLLOW_"+YEAR+"_"+MD+currentDistrict+"_"+safe(fam)+"_"+safe(fir)+".txt",
      data:new TextEncoder().encode("The candidate's passport is being renewed: the scan will be sent later.\r\n"
        +"Document required for the chosen destinations: "+(idRequirement()==="idcard"?"ID card or passport":"passport")+".\r\n"
        +"Declared on "+new Date().toISOString().slice(0,10)+".\r\n")});
    if(LETTER.dataUrl)files.push({name:"Letter_to_Host_Family_"+YEAR+"_"+MD+currentDistrict+"_"+safe(fam)+"_"+safe(fir)+"."+LETTER.ext,data:dataUrlToBytes(LETTER.dataUrl)});
    if(typeof SIGN_EXTRAS!=="undefined")SIGN_EXTRAS.forEach(function(x){files.push({name:x.name,data:x.data});});
    const zipName="Dossier_YCE_"+YEAR+"_"+MD+currentDistrict+"_"+safe(fam)+"_"+safe(fir)+".zip";
    const zblob=await buildZip(files,"application/zip");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(zblob);a.download=zipName;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(a.href);},5000);
    setStatus("✔ Dossier generated: "+zipName+" — "+files.length+" file(s): "+files.map(function(f){return f.name;}).join(", "),false);
    if(!SIGN_MODE&&!vaultOpen()){ // coffre en pause : le candidat garde son dossier
      setStatus("✔ Dossier generated: "+zipName+" — "+files.length+" file(s). Keep this ZIP in a safe place: the application vault is not open yet. Tell your district coordinator that your file is ready; do not send it by e-mail.",false);
    }else if(!SIGN_MODE){ // étape suivante du candidat : déposer ce ZIP dans le coffre (pas d'envoi par e-mail)
      setStatus("✔ Dossier generated: "+zipName+" — "+files.length+" file(s). Next step: upload this ZIP from your Downloads folder to the application vault with the 🔐 button.",false);
      document.getElementById("vault-btn").style.display="";
    }
  }catch(e){
    console.error(e);setStatus("⚠ Error: "+e.message,true);
  }finally{btn.disabled=false;}
}

// coffre des dossiers : le candidat y dépose le ZIP, qui circule ensuite parent → club → district → national
// coffre ouvert aux candidats ? (VAULT_OPEN, districts_data.js)
function vaultOpen(){return (typeof VAULT_OPEN==="undefined"||VAULT_OPEN)&&typeof SUPABASE_URL!=="undefined"&&!!SUPABASE_URL;}
function openVault(){window.open("yce_vault.html","_blank","noopener");}

// mode admin : affiche / replie "Other template" et "Country" dans la barre du bas
function adminOptions(){
  const b=document.getElementById("opt-btn"),open=b.getAttribute("aria-expanded")!=="true";
  b.setAttribute("aria-expanded",String(open));b.classList.toggle("on",open);
  ["tpl-btn","ctry-btn"].forEach(function(id){document.getElementById(id).style.display=open?"":"none";});
}

// -------------------- initialisation --------------------
async function init(){
  render();initLists();sigInit();upd();
  // l'année affichée (titre, en-tête, statut) vient de la constante YEAR (camps_data.js)
  document.querySelectorAll(".yr").forEach(function(s){s.textContent=YEAR;});
  document.title=document.title.replace(/20\d\d/,YEAR);
  const dl=document.getElementById("dist-letters"); // districts déclarés dans districts_data.js (page d'administration)
  if(dl&&typeof DISTRICTS!=="undefined")dl.textContent=Object.keys(DISTRICTS).sort().join(" · ");
  const bs=document.getElementById("build");
  if(bs&&typeof BUILD!=="undefined")bs.textContent="(build "+BUILD.replace(/^v/,"")+")";
  if(!SIGN_MODE)restoreDraft(); // les écrans de signature partent toujours du dossier chargé, jamais d'un brouillon local
  const params=new URLSearchParams(location.search);
  if(SIGN_MODE){
    document.getElementById("sign-banner").style.display="";
    document.getElementById("sign-mode-title").textContent=
      SIGN_CLUB?"Club chairman signing mode.":"District coordinator signing mode.";
    const cb=document.getElementById("commit-btn");
    if(cb)cb.style.display="none";
    document.getElementById("btn-gen").textContent="\u270d Sign & download the countersigned dossier";
    // ecran minimal : fiche resume + cadres de signature ; le formulaire complet reste consultable
    const root=document.getElementById("form-root");
    const card=document.createElement("div");
    card.innerHTML='<div class="section"><div class="sec-head"><span class="sec-title">Candidate summary</span>'
      +'<span class="sec-note">read from the loaded dossier</span></div>'
      +'<div class="sec-body" id="sign-summary" style="display:block;font-size:13px;line-height:2;">Load the candidate&rsquo;s dossier above.</div></div>'
      // le president lit le texte du Commitment qu'il contresigne (comme le candidat dans le formulaire)
      +(SIGN_CLUB?'<div class="section"><div class="sec-head" onclick="this.parentNode.classList.toggle(\'closed\')">'
        +'<span class="sec-title">Commitment to Reciprocity</span>'
        +'<span class="sec-note">please read — your signature is also inserted in this document</span>'
        +'<span class="sec-toggle">▼</span></div>'
        +'<div class="sec-body"><div class="fld w6" style="grid-column:span 6"><div class="commit-text" id="commit-view-text">'
        +'<p>Load the candidate’s dossier above to display the Commitment text.</p></div></div></div></div>':'')
      +'<div class="section"><div class="sec-head"><span class="sec-title">'
      +(SIGN_CLUB?"Your signature \u2014 Lions Club chairman":"Your signatures \u2014 district")
      +'</span></div><div class="sec-body" id="sign-pads"></div></div>'
      +'<div style="text-align:center;margin-bottom:14px;"><button class="tpl-btn" id="reveal-form">\ud83d\udd0d Review the full form</button></div>';
    root.parentNode.insertBefore(card,root);
    document.getElementById("reveal-form").onclick=function(){
      root.style.display=root.style.display==="none"?"":"none";
    };
    const pads=document.getElementById("sign-pads");
    (SIGN_CLUB?["club"]:["mdyce","authycec"]).forEach(function(k){
      const cv=document.getElementById("sig-"+k);
      if(cv)pads.appendChild(cv.closest(".fld"));
      const st=SIGS[k];
      if(st){const d=document.getElementById("f-"+st.dateRef);if(d)pads.appendChild(d.closest(".fld"));}
    });
    root.style.display="none";
  }
  if(IS_ADMIN){
    // les liens vers le suivi, les camps et l'administration sont dans le menu des outils (js/toolnav.js) ;
    // ici seulement les réglages propres au formulaire, repliés derrière un bouton
    document.getElementById("opt-btn").style.display="";
    const sel=document.getElementById("ctry-sel");
    sel.innerHTML=COUNTRIES.map(function(c){return '<option value="'+c.code+'"'+(c.code===CTRY?' selected':'')+'>'+c.name+' ('+c.dial+')</option>';}).join("");
  }
  wirePhones();
  // une saisie manuelle dans Nationality/Country annule le marquage "valeur auto"
  ["G20","G22"].forEach(function(r){
    const el=document.getElementById("f-"+r);
    if(el)el.addEventListener("input",function(){el.dataset.auto="";});
  });
  const d=(params.get("district")||"").toUpperCase();
  { // le fichier de référence est neutre : on y écrit le MD/pays du déploiement, et le district s'il est connu
    try{
      const cfg=(/^[A-Z][A-Z0-9]{0,3}$/.test(d)&&typeof DISTRICTS!=="undefined")?DISTRICTS[d]||null:null;
      const entries=await unzip(templateBuf||b64ToBuf(TEMPLATE_B64));
      const sheet=entries.find(function(e){return e.name==="xl/worksheets/sheet1.xml";});
      let xml=new TextDecoder().decode(sheet.data);
      let cells=[["V1",MD_COUNTRY],["AB1",MD]];
      if(cfg)cells=cells.concat([["AF1",d],["AH78",MD+" "+d],["AE67",MD+d],["AH85",MD+d],
        ["F104",MD_COUNTRY+"/"+MD+d],["I78",cfg.name],["E79",cfg.email],["E80",cfg.mobile]]);
      cells.forEach(function(p){xml=setCell(xml,p[0],p[1],p[0]==="AB1");});
      xml=yearizeTemplate(xml); // modèle d'une autre année que YEAR : année, date de référence de l'âge (1er juillet) et dates proposées
      sheet.data=new TextEncoder().encode(xml);
      templateBuf=await (await buildZip(entries)).arrayBuffer();
      if(cfg)setStatus("District "+MD+" "+d+" form ready — YCE coordinator: "+cfg.name,false);
      // lien "Download form" du site : télécharge le formulaire vierge estampillé du district
      if(params.has("download")){
        const blob=new Blob([templateBuf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
        const a=document.createElement("a");
        a.href=URL.createObjectURL(blob);
        a.download="Application_form_"+YEAR+"_"+MD+d+".xlsx";
        document.body.appendChild(a);a.click();a.remove();
        setTimeout(function(){URL.revokeObjectURL(a.href);},5000);
        setStatus("⬇ Application_form_"+YEAR+"_"+MD+d+".xlsx downloaded (blank, District "+MD+" "+d+") — you can also fill it in online right here.",false);
      }
    }catch(e){
      setStatus("⚠ Could not stamp the template ("+e.message+") — using it as is.",true);
    }
  }
  await syncFromTemplate(templateBuf||b64ToBuf(TEMPLATE_B64));
  applyCountry();
  commitShow();
  if(DRAFT_INFO)setStatus(document.getElementById("status").textContent+"  ·  "+DRAFT_INFO,false);
}
init();
