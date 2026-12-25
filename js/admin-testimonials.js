// admin-testimonials.js — onglet « Site & season » : témoignages de la page d'accueil.
// Chargé par yce_admin.html après admin-people.js (dont il reprend le principe : liste, Edit, ajout, retrait, ordre ▲ ▼,
// publié avec « Save the data » dans la constante TESTIMONIALS de districts_data.js). Scripts classiques, portée globale.
"use strict";
let TESTI_W={note:"",items:[]}; // copie en cours d'édition de TESTIMONIALS
let TESTI_EDIT=null;            // null = pas d'édition, -1 = nouveau témoignage, n = index
const TESTI_MAX={name:40,place:60,text:700,note:200};

function testiClean(v){ // valeurs enregistrées : textes bornés, sans espaces superflus
  const c=function(x,n){return String(x==null?"":x).replace(/\s+/g," ").trim().slice(0,n);};
  return {name:c(v.name,TESTI_MAX.name),place:c(v.place,TESTI_MAX.place),text:c(v.text,TESTI_MAX.text)};
}
function testiValues(){
  return {note:String(TESTI_W.note||"").replace(/\s+/g," ").trim().slice(0,TESTI_MAX.note),
    items:TESTI_W.items.map(testiClean).filter(function(x){return x.name&&x.text;})};
}
function testiLoad(t){ // t = TESTIMONIALS (ou null)
  t=t||{};
  TESTI_W={note:t.note||"",items:(Array.isArray(t.items)?t.items:[]).map(function(x){return testiClean(x||{});})};
  TESTI_EDIT=null;testiShow();
}
function testiForm(i){
  const isNew=i<0,m=isNew?{}:TESTI_W.items[i];
  return '<div class="dist-form"><div class="dist-form-title">'+(isNew?"New testimonial":esc(m.name||"Testimonial"))+'</div><div class="dist-grid">'
    +'<div class="fld w2"><label class="flbl" for="ti-name">First name only</label><input id="ti-name" maxlength="'+TESTI_MAX.name+'" value="'+esc(m.name||"")+'"></div>'
    +'<div class="fld w4"><label class="flbl" for="ti-place">Place / camp (e.g. Oulu, Finland)</label><input id="ti-place" maxlength="'+TESTI_MAX.place+'" value="'+esc(m.place||"")+'"></div>'
    +'<div class="fld w6"><label class="flbl" for="ti-text">Message (in English — translate it if needed)</label><textarea id="ti-text" rows="5" maxlength="'+TESTI_MAX.text+'">'+esc(m.text||"")+'</textarea></div>'
    +'</div><div class="dist-actions"><button class="btn" onclick="testiApply()">✔ Apply</button><button class="btn2" onclick="testiCancel()">Cancel</button>'
    +(isNew?"":'<button class="btn2 danger" style="margin-left:auto" onclick="testiRemove()">🗑 Remove</button>')
    +'</div><span class="hint">Applied changes are published with “Save the data” below.</span></div>';
}
function testiShow(){
  const E=TESTI_EDIT,list=TESTI_W.items;
  const rows=list.map(function(m,i){
    const short=m.text.length>150?m.text.slice(0,150)+"…":m.text;
    return '<div class="dist-item'+(E===i?" editing":"")+'"><div class="dist-who"><b>'+esc(m.name||"—")+'</b>'
      +(m.place?'<span>'+esc(m.place)+'</span>':"")+'<span>“'+esc(short)+'”</span></div>'
      +'<span class="team-move"><button class="btn2" title="Move up" aria-label="Move up" onclick="testiMove('+(+i)+',-1)"'+(i===0?" disabled":"")+'>▲</button>'
      +'<button class="btn2" title="Move down" aria-label="Move down" onclick="testiMove('+(+i)+',1)"'+(i===list.length-1?" disabled":"")+'>▼</button></span>'
      +'<button class="btn2" onclick="testiEdit('+(+i)+')">✏️ Edit</button></div>'
      +(E===i?testiForm(i):"");
  }).join("");
  document.getElementById("testi-body").innerHTML=
    '<div class="fld w6"><span class="hint">Shown in “Testimonials” on the home page. <b>First name only</b> — never a surname, address, e-mail or phone number — and only with the agreement of the young person (and of a parent if under 18). With no testimonial the section is hidden.</span>'
    +'<div class="dist-list" style="margin-top:8px">'+(rows||'<span class="hint">No testimonial yet.</span>')+(E===-1?testiForm(-1):"")+'</div>'
    +(E===null?'<button class="btn2" style="margin-top:8px;align-self:flex-start" onclick="testiEdit(-1)">➕ Add a testimonial</button>':"")+'</div>'
    +'<div class="fld w6"><label class="flbl" for="ti-note">Note under the testimonials (optional, e.g. “Messages about Finland, summer 2026 — the French ones are translated.”)</label>'
    +'<input id="ti-note" maxlength="'+TESTI_MAX.note+'" value="'+esc(TESTI_W.note||"")+'" oninput="testiNote(this)"></div>';
  const first=document.querySelector("#testi-body .dist-form input");if(first)first.focus();
}
function testiNote(el){TESTI_W.note=el.value;}
function testiEdit(i){TESTI_EDIT=i;testiShow();}
function testiCancel(){TESTI_EDIT=null;testiShow();}
function testiApply(){
  const v=testiClean({name:document.getElementById("ti-name").value,place:document.getElementById("ti-place").value,text:document.getElementById("ti-text").value});
  if(!v.name){log("The first name is required.","err");return;}
  if(!v.text){log("The message is required.","err");return;}
  if(/@|https?:\/\/|www\./i.test(v.name+" "+v.place+" "+v.text)){log("Remove e-mail addresses and links from the testimonial.","err");return;}
  if(/\+?\d[\d ().\-]{7,}\d/.test(v.name+" "+v.place+" "+v.text)){log("Remove phone numbers or long numbers from the testimonial.","err");return;}
  if(/\s/.test(v.name)&&!confirm("“"+v.name+"” looks like a first and a last name. The site shows first names only — keep it anyway?"))return;
  if(TESTI_EDIT<0)TESTI_W.items.push(v);else TESTI_W.items[TESTI_EDIT]=v;
  const added=TESTI_EDIT<0;TESTI_EDIT=null;testiShow();
  log(esc(v.name)+(added?" added":" updated")+" — press “Save the data” to publish.","info");
}
function testiRemove(){
  const m=TESTI_W.items[TESTI_EDIT];
  if(!confirm("Remove the testimonial of "+(m.name||"this person")+"?"))return;
  TESTI_W.items.splice(TESTI_EDIT,1);TESTI_EDIT=null;testiShow();
  log(esc(m.name||"Testimonial")+" removed — press “Save the data” to publish.","info");
}
function testiMove(i,dir){
  const l=TESTI_W.items,j=i+dir;if(j<0||j>=l.length)return;
  const x=l[i];l[i]=l[j];l[j]=x;TESTI_EDIT=null;testiShow();
}
