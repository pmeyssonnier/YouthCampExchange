// site-explorer.js — annuaire des camps : filtres, tri, table, onglets
// Chargé par index.html ; scripts classiques partageant la portée globale.
let sortCol='continent',sortDir=1;
let selContinents=new Set(),selCountries=new Set();
let filterAge=null,periodType='none',periodRange=null;
const CONT_ORDER=['Africa','Asia','Europe','Middle America','North America','Oceania','South America'];
const CONT_COLORS={'Africa':'b-Africa','Asia':'b-Asia','Europe':'b-Europe','North America':'b-NorthAmerica','Middle America':'b-MiddleAmerica','Oceania':'b-Oceania','South America':'b-SouthAmerica'};

let selStates=new Set();
let selSeasons=new Set();
let filterWinter=false; // seulement les camps d'hiver (champ winter)
let filterInclusive=false; // seulement les camps pour personnes en situation de handicap (champ inclusive)

// Nombres des puces : chaque filtre compte les camps qui passent TOUS les autres filtres (pas le sien),
// donc un choix de saison ou d'âge met à jour les continents, les pays et les États.
// skip : lettres des filtres ignorés — s saison, c continent, k pays, t État, i inclusion, w hiver. L'âge et la période comptent toujours.
// État : un camp sans État (hors USA/Canada) ne reste affiché que si son pays a été coché ; sinon cocher « Ontario » laisserait tous les autres pays.
function campMatches(c,skip){
  if(skip.indexOf('s')<0&&selSeasons.size>0&&!selSeasons.has(c.season))return false;
  if(skip.indexOf('c')<0&&selContinents.size>0&&!selContinents.has(c.continent))return false;
  if(skip.indexOf('k')<0&&selCountries.size>0&&!selCountries.has(c.country))return false;
  if(skip.indexOf('t')<0&&selStates.size>0&&(c.state?!selStates.has(c.state):!selCountries.has(c.country)))return false;
  if(skip.indexOf('i')<0&&filterInclusive&&!c.inclusive)return false;
  if(skip.indexOf('w')<0&&filterWinter&&!c.winter)return false;
  if(filterAge!==null&&(filterAge<c.age_min||filterAge>c.age_max))return false;
  if(periodRange){const{start,end}=periodRange;if(!c.arrival||!c.departure||c.departure<start||c.arrival>end)return false;}
  return true;
}
function facetCounts(key,skip){
  const counts={};CAMPS.forEach(c=>{if(c[key]&&campMatches(c,skip))counts[c[key]]=(counts[c[key]]||0)+1;});
  return counts;
}
function renderSeasonPills(){
  const el=document.getElementById('seas-pills');if(!el)return;
  const sec=document.getElementById('sec-season');if(sec){sec.hidden=!MULTI_SEASON;if(sec.nextElementSibling)sec.nextElementSibling.hidden=!MULTI_SEASON;} // une seule saison : le filtre ne sert à rien
  const counts=facetCounts('season','s'),all={};CAMPS.forEach(c=>{if(c.season)all[c.season]=1;});
  el.innerHTML=Object.keys(all).sort().map(s=>
    `<div class="pill${selSeasons.has(s)?' on':''}${counts[s]?'':' zero'}" data-ss="${esc(s)}" onclick="toggleSeason(${jsArg(s)})">${esc(s)} <span style="opacity:0.6">${counts[s]||0}</span></div>`
  ).join('');
}
function initSeasonPills(){renderSeasonPills();}
function renderInclusivePill(){
  const el=document.getElementById('incl-pills');if(!el)return;
  const n=CAMPS.filter(c=>c.inclusive&&campMatches(c,'i')).length;
  el.innerHTML=`<div class="pill${filterInclusive?' on':''}${n?'':' zero'}" onclick="toggleInclusive()">♿ Inclusion camps <span style="opacity:0.6">${n}</span></div>`;
}
function renderWinterPill(){
  const el=document.getElementById('winter-pills');if(!el)return;
  const n=CAMPS.filter(c=>c.winter&&campMatches(c,'w')).length;
  el.innerHTML=`<div class="pill${filterWinter?' on':''}${n?'':' zero'}" onclick="toggleWinter()">❄ Winter camps <span style="opacity:0.6">${n}</span></div>`;
}
function toggleWinter(){filterWinter=!filterWinter;applyFilters();}
function toggleInclusive(){filterInclusive=!filterInclusive;applyFilters();}
function refreshFacets(){renderStateList();renderInclusivePill();renderWinterPill();renderSeasonPills();renderContinentPills();renderCountryList();} // les États d'abord : la liste peut vider selStates, dont dépendent les autres compteurs
function toggleSeason(s){
  if(selSeasons.has(s))selSeasons.delete(s);else selSeasons.add(s);
  applyFilters();
}

function renderStateList(){
  const stateCtries=['United States','Canada'];
  const base=(selCountries.size>0
    ?CAMPS.filter(c=>selCountries.has(c.country)&&stateCtries.includes(c.country))
    :CAMPS.filter(c=>stateCtries.includes(c.country))).filter(c=>campMatches(c,'ckt'));
  const hasCtx=selCountries.size>0
    ?[...selCountries].some(c=>stateCtries.includes(c))
    :selContinents.size===0||[...selContinents].some(c=>c==='North America');
  const section=document.getElementById('state-section');
  const hr=document.getElementById('state-hr');
  if(!hasCtx||base.length===0){section.style.display='none';hr.style.display='none';selStates.clear();return;}
  const counts={};
  base.forEach(c=>{if(c.state)counts[c.state]=(counts[c.state]||0)+1;});
  selStates.forEach(st=>{if(!counts[st])counts[st]=0;}); // un État coché reste dans la liste (0) : on peut le décocher
  const states=Object.keys(counts).sort();
  if(!states.length){section.style.display='none';hr.style.display='none';selStates.clear();return;}
  section.style.display='';hr.style.display='';
  const ss=document.getElementById('sel-state');if(ss)ss.textContent=selStates.size?'· '+selStates.size+' selected':'';
  document.getElementById('s-list').innerHTML=states.map(s=>
    `<div class="mitem ${selStates.has(s)?'on':''}" onclick="toggleState(${jsArg(s)})">
      <div class="chk ${selStates.has(s)?'on':''}">✓</div>
      <span>${esc(s)}</span><span class="mcount">${counts[s]}</span>
    </div>`
  ).join('');
}

function toggleState(s){
  if(selStates.has(s))selStates.delete(s);else selStates.add(s);
  applyFilters();
}

function getFiltered(){return CAMPS.filter(c=>campMatches(c,''));}

function getSorted(arr){
  return[...arr].sort((a,b)=>{
    const col=sortCol;let va=a[col],vb=b[col];
    if(col==='continent'){
      const ci=v=>CONT_ORDER.indexOf(v);
      if(ci(va)!==ci(vb))return(ci(va)-ci(vb))*sortDir;
      if(a.country!==b.country)return a.country.localeCompare(b.country)*sortDir;
      return a.camp_name.localeCompare(b.camp_name)*sortDir;
    }
    if(col==='country'){if(va!==vb)return va.localeCompare(vb)*sortDir;return a.camp_name.localeCompare(b.camp_name)*sortDir;}
    if(col==='cs'||col==='fee_num'){ // valeur absente (pas de date, pas de prix) : toujours en dernier, quel que soit le sens
      const ta=col==='cs'?(a.cs?a.cs.getTime():null):a.fee_num,tb=col==='cs'?(b.cs?b.cs.getTime():null):b.fee_num;
      if(ta==null||tb==null)return ta==null&&tb==null?a.camp_name.localeCompare(b.camp_name):(ta==null?1:-1);
      return ta===tb?a.camp_name.localeCompare(b.camp_name):(ta<tb?-1:1)*sortDir;
    }
    else if(va instanceof Date&&vb instanceof Date){va=va?va.getTime():0;vb=vb?vb.getTime():0;}
    else if(typeof va==='string'&&typeof vb==='string')return va.localeCompare(vb)*sortDir;
    if(va==null)va=0;if(vb==null)vb=0;
    return(va-vb)*sortDir;
  });
}

function sortBy(col){
  if(sortCol===col)sortDir*=-1;else{sortCol=col;sortDir=1;}
  markSort();renderTable();
}
// flèche de tri dans l'en-tête du tableau (partagée avec le tri du téléphone)
function markSort(){
  document.querySelectorAll('th').forEach(th=>{th.classList.remove('asc','desc');if(th.dataset.c===sortCol)th.classList.add(sortDir===1?'asc':'desc');});
}

function renderTable(){
  const filtered=getSorted(getFiltered());
  const tbody=document.getElementById('tbody');
  document.getElementById('s-shown').textContent=filtered.length;
  document.getElementById('r-info').textContent=`${filtered.length} / ${CAMPS.length} camps`;
  renderMobileCards(filtered);renderFilterChips();
  if(typeof mapFiltersChanged==='function')mapFiltersChanged();
  const ap=document.getElementById('fp-apply');if(ap)ap.textContent=`Show ${filtered.length} camp${filtered.length===1?'':'s'}`;
  if(!filtered.length){tbody.innerHTML=`<tr><td colspan="9" class="no-data">No camps match current filters</td></tr>`;return;}
  const isFreeStr=f=>f&&(f.startsWith('0 ')||f==='0');
  tbody.innerHTML=filtered.map(c=>{
    const bc=CONT_COLORS[c.continent]||'b-Asia';
    const feeHtml=isFreeStr(c.fee)?'<span class="fee-v free">FREE</span>':`<span class="fee-v">${esc(c.fee||'—')}</span>`;
    const campPer=c.cs&&c.ce?`<span class="dt-accent">${fmtDate(c.camp_starts)}</span><br><span class="dt">${fmtDate(c.camp_ends)}</span>`:'—';
    const fam2Per=c.fs2?`<br><span class="dt-accent">${fmtDate(c.family_stay2_starts)}</span><br><span class="dt">${fmtDate(c.family_stay2_ends)}</span>`:''; // 2e séjour : seconde ligne seulement s'il existe
    const famPer=(c.fs?`<span class="dt-accent">${fmtDate(c.family_stay_starts)}</span><br><span class="dt">${fmtDate(c.family_stay_ends)}</span>`:'<span class="dt">—</span>')+fam2Per;
    const presPer=c.arrival&&c.departure?`<span style="color:var(--orange)">${fmtDate2(c.arrival)}</span><br><span class="dt">${fmtDate2(c.departure)}</span>`:'—';
    return`<tr class="clickable-row" data-idx="${c._idx}" onclick="showCampDetail(${c._idx})">
      <td><span class="badge ${bc}">${esc(c.continent)}</span></td>
      <td>${flagged(c.country)}</td><td class="dt" style="font-size:10px;color:var(--blue)">${esc(c.state||'')}</td><td class="camp-nm">${esc(titleCase(c.camp_name))}${typeChips(c)?' '+typeChips(c):''}</td>
      <td>${esc(c.age_requirements)}</td><td>${feeHtml}</td>
      <td class="dt">${campPer}</td><td class="dt">${famPer}</td><td class="dt">${presPer}</td>
    </tr>`;
  }).join('');
}

// liste mobile en cartes (≤900px) — le tableau est masqué par le CSS à cette largeur
// tri de la liste mobile (à droite du bouton Filters) : pays, nom, date, prix.
// Masqué pour 0 ou 1 camp ; sans « Country » (ou « Continent ») quand les camps affichés sont tous du même pays (continent).
const M_SORTS=[['continent','Continent'],['country','Country'],['camp_name','Name'],['cs','Date'],['fee_num','Price']];
function renderMobileSort(filtered){
  const wrap=document.getElementById('m-sort-wrap'),sel=document.getElementById('m-sort');if(!wrap||!sel)return;
  if(filtered.length<2){wrap.hidden=true;return;}
  wrap.hidden=false;
  const oneCountry=new Set(filtered.map(c=>c.country)).size<2;
  const oneContinent=new Set(filtered.map(c=>c.continent)).size<2;
  const opts=M_SORTS.filter(o=>!(o[0]==='country'&&oneCountry)&&!(o[0]==='continent'&&oneContinent));
  const cur=opts.some(o=>o[0]===sortCol)?sortCol:'';
  sel.innerHTML=(cur?'':'<option value="" selected>Sort by…</option>')+opts.map(o=>`<option value="${o[0]}"${o[0]===cur?' selected':''}>${o[1]}</option>`).join('');
  const d=document.getElementById('m-sortdir');if(d){d.textContent=sortDir===1?'↑':'↓';d.hidden=!cur;d.title=sortDir===1?'Ascending':'Descending';}
}
function mobileSort(v){if(!v)return;sortCol=v;sortDir=1;markSort();renderTable();}
function mobileSortDir(){sortDir*=-1;markSort();renderTable();}
function renderMobileCards(filtered){
  renderMobileSort(filtered);
  const mc=document.getElementById('m-cards');if(!mc)return;
  if(!filtered.length){mc.innerHTML=`<div class="no-data">No camps match current filters</div>`;return;}
  const isFreeStr=f=>f&&(f.startsWith('0 ')||f==='0');
  mc.innerHTML=filtered.map(c=>{
    const bc=CONT_COLORS[c.continent]||'b-Asia';
    const feeHtml=isFreeStr(c.fee)?'<span class="cc-chip cc-free">FREE</span>':(c.fee?`<span class="cc-chip cc-fee">${esc(c.fee)}</span>`:'');
    const seasHtml=c.season&&MULTI_SEASON?`<span class="cc-chip cc-season">📅 ${esc(c.season)}</span>`:'';
    return`<div class="camp-card" onclick="showCampDetail(${c._idx})">
      <div class="mc-top"><div class="cc-name">${esc(titleCase(c.camp_name))}</div><span class="badge ${bc}">${esc(c.continent)}</span></div>
      <div class="mc-ctry">${flagged(c.country)}${c.state?' — '+esc(c.state):''}</div>
      <div class="cc-row"><span class="cc-chip cc-age">👤 ${esc(c.age_requirements)}</span>${feeHtml}${seasHtml}${typeChips(c)}</div>
      <div class="cc-dates">${periodRows(c)}</div>
    </div>`;
  }).join('');
}

// puces des filtres actifs + pastille du bouton ⚙ Filters (barre mobile)
function renderFilterChips(){
  const scont=document.getElementById('sel-continent');
  if(scont)scont.textContent=selContinents.size?'· '+selContinents.size+' selected':'';
  const bar=document.getElementById('f-chips');if(!bar)return;
  const parts=[];
  selSeasons.forEach(s=>parts.push([`🗓️ <b>${esc(s)}</b>`,()=>toggleSeason(s)]));
  selContinents.forEach(c=>parts.push([`🌍 <b>${esc(c)}</b>`,()=>toggleContinent(c)]));
  selCountries.forEach(c=>parts.push([`🗺️ <b>${esc(c)}</b>`,()=>toggleCountry(c)]));
  selStates.forEach(s=>parts.push([`📍 <b>${esc(s)}</b>`,()=>toggleState(s)]));
  if(filterWinter)parts.push([`❄ <b>Winter</b>`,()=>toggleWinter()]);
  if(filterInclusive)parts.push([`♿ <b>Inclusion</b>`,()=>toggleInclusive()]);
  if(filterAge!==null)parts.push([`👤 <b>${filterAge} y</b>`,()=>{document.getElementById('age-in').value='';applyFilters();}]);
  if(periodType!=='none'&&periodRange){
    const sel=document.getElementById('p-sel');
    const o=sel._opts&&sel._opts[+sel.value];
    parts.push([`📅 <b>${esc(o?o.label:'Period')}</b>`,()=>setPeriodType('none')]);
  }
  window._fchip=parts.map(p=>p[1]);
  bar.innerHTML=parts.map((p,i)=>`<button class="m-chip" onclick="_fchip[${i}]()">${p[0]}<span class="x">✕</span></button>`).join('');
  const b=document.getElementById('f-badge');if(b){b.textContent=parts.length;b.hidden=!parts.length;}
}

function openFilters(){
  document.querySelector('.filters-panel').classList.add('open');
  document.getElementById('f-backdrop').classList.add('open');
  document.body.classList.add('flock');
}
function closeFilters(){
  document.querySelector('.filters-panel').classList.remove('open');
  document.getElementById('f-backdrop').classList.remove('open');
  document.body.classList.remove('flock');
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeFilters();});

function renderContinentPills(){
  const el=document.getElementById('cont-pills');if(!el)return;
  const counts=facetCounts('continent','ckt'),all={};CAMPS.forEach(c=>{all[c.continent]=1;});
  el.innerHTML=CONT_ORDER.filter(ct=>all[ct]).map(ct=>
    `<div class="pill${selContinents.has(ct)?' on':''}${counts[ct]?'':' zero'}" data-ct="${esc(ct)}" onclick="toggleContinent(${jsArg(ct)})">${esc(ct)} <span style="opacity:0.6">${counts[ct]||0}</span></div>`
  ).join('');
}
function initContinentPills(){renderContinentPills();}

function toggleContinent(ct){
  if(selContinents.has(ct))selContinents.delete(ct);else selContinents.add(ct);
  selCountries.clear();applyFilters();
}

function renderCountryList(){
  const srch=document.getElementById('c-srch').value.toLowerCase();
  const base=CAMPS.filter(c=>campMatches(c,'kt'));
  const counts={};base.forEach(c=>counts[c.country]=(counts[c.country]||0)+1);
  selCountries.forEach(c=>{if(!counts[c])counts[c]=0;}); // un pays coché reste dans la liste (0) même si un autre filtre l'exclut
  const countries=Object.keys(counts).sort().filter(c=>c.toLowerCase().includes(srch));
  const sc=document.getElementById('sel-country');if(sc)sc.textContent=selCountries.size?'· '+selCountries.size+' selected':'';
  const el=document.getElementById('c-list');
  if(!countries.length){el.innerHTML=`<div class="mitem" style="color:var(--muted)">No countries found</div>`;return;}
  el.innerHTML=countries.map(c=>
    `<div class="mitem ${selCountries.has(c)?'on':''}" onclick="toggleCountry(${jsArg(c)})">
      <div class="chk ${selCountries.has(c)?'on':''}">✓</div><span>${esc(c)}</span><span class="mcount">${counts[c]}</span>
    </div>`
  ).join('');
}

function toggleCountry(c){if(selCountries.has(c))selCountries.delete(c);else selCountries.add(c);applyFilters();}

function toggleAcc(id){document.getElementById(id).classList.toggle('closed');}

function setPeriodType(t){
  periodType=t;
  document.querySelectorAll('.ptab').forEach(p=>p.classList.toggle('on',p.dataset.t===t));
  const sel=document.getElementById('p-sel'),hint=document.getElementById('p-hint');
  if(t==='none'){sel.style.display='none';hint.style.display='none';periodRange=null;applyFilters();return;}
  sel.style.display='block';hint.style.display='block';populatePeriodSelect(t);
}

// bornes de la saison dérivées des données : du 1er mois d'arrivée au dernier mois de départ
const SEASON_RANGE=(function(){
  const arr=CAMPS.map(c=>c.arrival).filter(Boolean),dep=CAMPS.map(c=>c.departure).filter(Boolean);
  if(!arr.length)return{start:new Date(),end:new Date()};
  const min=new Date(Math.min(...arr)),max=new Date(Math.max(...dep));
  return{start:new Date(min.getFullYear(),min.getMonth(),1),end:new Date(max.getFullYear(),max.getMonth()+1,0)};
})();

function populatePeriodSelect(t){
  const MONTHS=[];
  for(let d=new Date(SEASON_RANGE.start);d<=SEASON_RANGE.end;d=new Date(d.getFullYear(),d.getMonth()+1,1)){
    let lbl=d.toLocaleDateString('en-GB',{month:'long',year:'numeric'});
    lbl=lbl.charAt(0).toUpperCase()+lbl.slice(1);
    MONTHS.push({y:d.getFullYear(),m:d.getMonth(),lbl});
  }
  const sel=document.getElementById('p-sel');let opts=[];
  if(t==='month'){opts=MONTHS.map((m,i)=>({value:i,label:m.lbl,start:new Date(m.y,m.m,1),end:new Date(m.y,m.m+1,0)}));}
  else if(t==='qzn'){MONTHS.forEach(m=>{const d=new Date(m.y,m.m+1,0).getDate();opts.push({value:opts.length,label:`1–15 ${m.lbl}`,start:new Date(m.y,m.m,1),end:new Date(m.y,m.m,15)});opts.push({value:opts.length,label:`16–${d} ${m.lbl}`,start:new Date(m.y,m.m,16),end:new Date(m.y,m.m,d)});});}
  else if(t==='week'){let d=new Date(SEASON_RANGE.start);while(d<=SEASON_RANGE.end){const we=new Date(d);we.setDate(we.getDate()+6);opts.push({value:opts.length,label:`Wk ${d.toLocaleDateString('en-GB',{day:'2-digit',month:'short'})} – ${we.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}`,start:new Date(d),end:new Date(we)});d=new Date(d);d.setDate(d.getDate()+7);}}
  // ne garder que les périodes où au moins un camp est présent (arrivée → départ)
  opts=opts.filter(o=>CAMPS.some(c=>c.arrival&&c.departure&&!(c.departure<o.start||c.arrival>o.end)));
  opts.forEach((o,i)=>o.value=i);
  sel.innerHTML=opts.map(o=>`<option value="${o.value}">${o.label}</option>`).join('');
  sel._opts=opts;
  const today=new Date();const idx=opts.findIndex(o=>o.start<=today&&today<=o.end);
  sel.selectedIndex=idx>=0?idx:0;applyFilters();
}

function applyFilters(){
  const ageEl=document.getElementById('age-in');filterAge=ageEl.value?+ageEl.value:null;
  if(periodType!=='none'){const sel=document.getElementById('p-sel');const opts=sel._opts;if(opts&&opts.length){const o=opts[+sel.value];periodRange=o?{start:o.start,end:o.end}:null;}}
  else periodRange=null;
  refreshFacets();
  renderTable();
}

function resetFilters(){
  selContinents.clear();selCountries.clear();selStates.clear();selSeasons.clear();filterInclusive=false;filterWinter=false;filterAge=null;periodType='none';periodRange=null;
  document.getElementById('age-in').value='';document.getElementById('c-srch').value='';
  document.querySelectorAll('.pill').forEach(p=>p.classList.remove('on'));
  setPeriodType('none');refreshFacets();renderTable();
}

function switchTab(id,btn){
  document.querySelectorAll('.tab-content').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById(`tab-${id}`).classList.add('active');btn.classList.add('active');
  if(id==='map'&&!mapInited)initMap();
}

// jump from the Belgium section straight to the Belgian camp in the explorer
function focusBelgium(){
  resetFilters();
  selCountries.add('Belgium');renderCountryList();applyFilters();
  const first=CAMPS.find(c=>c.country==='Belgium');
  if(first)showCampDetail(first._idx);
}
