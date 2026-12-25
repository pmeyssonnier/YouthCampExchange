// tracker-storage.js — persistance locale des lignes du tableau
// Chargé par yce_tracker.html ; scripts classiques partageant la portée globale.
"use strict";
const KEY="yce_tracker_"+YEAR;
const STATUSES=["Received","Under review","Incomplete","Complete — sent to MD","Placed","Withdrawn"];
let ROWS={};
// lignes des saisons plus anciennes que la précédente (noms, dates de naissance, e-mails des candidats) :
// effacées de ce navigateur ; la saison précédente reste consultable en revenant à son année
try{
  Object.keys(localStorage).forEach(function(k){
    const m=/^yce_tracker_(\d{4})$/.exec(k);
    if(m&&+m[1]<+YEAR-1)localStorage.removeItem(k);
  });
}catch(e){}
// problème d'enregistrement en cours, affiché tant qu'il dure
function saveWarn(msg){
  const el=document.getElementById("save-warn");if(!el)return;
  el.textContent=msg?"\u26a0 "+msg:"";el.hidden=!msg;
}
try{ROWS=JSON.parse(localStorage.getItem(KEY)||"{}")||{};}
catch(e){ROWS={};saveWarn("The rows saved in this browser could not be read. Drop the candidates\u2019 files again to rebuild the table.");}
function save(){
  try{
    // tableau vide : clé supprimée, ce qui réussit même quand le stockage est plein
    if(Object.keys(ROWS).length)localStorage.setItem(KEY,JSON.stringify(ROWS));
    else localStorage.removeItem(KEY);
    saveWarn("");
  }catch(e){
    saveWarn("Your latest changes are not being saved in this browser (storage full or blocked). Click \u201cExport CSV\u201d to keep a copy before you close this page.");
  }
}
function clearAll(){
  if(!confirm("Remove ALL rows from the tracker? (the received files themselves are not affected)"))return;
  ROWS={};save();render();
}

