// vault-president.js — coffre : page du président de club (demandes de signature, lecture de la fiche, signature à l'écran, renvoi).
// La base ne lui donne que club_requests() et la fiche de signature : aucune donnée du dossier n'arrive dans ce navigateur.
// Chargé par yce_vault.html après js/vault-dossier.js ; scripts classiques partageant la portée globale.
"use strict";
let REQUESTS = [], REQ = null, REQ_SHA = null;
const PAD = { ctx: null, len: 0, last: null };

async function loadRequests(){
  try{ REQUESTS = await API.clubRequests() || []; }
  catch(e){ REQUESTS = []; msg("Could not load the signature requests: " + e.message, "err"); }
  show("requests", REQUESTS.length > 0);
  const n = REQUESTS.filter(function(r){ return r.waiting; }).length;
  $("req-count").textContent = n ? n + " waiting for your signature" : "nothing to sign now";
  $("req-list").innerHTML = REQUESTS.map(function(r){
    return "<li><span><b>" + esc(r.candidate_name) + "</b> <span class=\"sub\">" + esc([r.club, "district " + r.district, "season " + r.season].filter(Boolean).join(" · ")) + "</span></span>" +
      (r.waiting ? ' <button class="btn" onclick="openRequest(' + jsArg(r.id) + ')">Read and sign</button>'
        : ' <span class="sub">' + (r.signed_at ? "✔ signed on " + fmtD(r.signed_at) : "no signature needed any more") + "</span>") + "</li>";
  }).join("");
}
function hasRequest(id){ return REQUESTS.some(function(r){ return r.id === id; }); }

async function openRequest(id){
  const r = REQUESTS.find(function(x){ return x.id === id; });
  if(!r) return;
  show("req-done", false);
  if(!r.waiting){ show("req-sign", false); msg("You have nothing to do for " + r.candidate_name + (r.signed_at ? ": you signed on " + fmtD(r.signed_at) + "." : "."), "ok"); return; }
  try{
    // la fiche affichée est celle du stockage, et c'est son empreinte, recalculée ici, qui sera signée
    const buf = await API.fileBytes({ path: r.sheet_path }), sha = await sha256Hex(buf);
    if(sha !== r.sheet_sha256) throw new Error("the stored document does not match its recorded fingerprint. Do not sign, and contact the national YCE team");
    const s = JSON.parse(new TextDecoder().decode(buf)), list = function(x){ return Array.isArray(x) ? x : []; };
    REQ = r; REQ_SHA = sha;
    $("rq-title").textContent = (s.name || r.candidate_name) + " asks for the support of your club";
    $("rq-facts").innerHTML = [["Sponsoring club", s.club || r.club], ["Club representative", s.representative], ["District", s.district || r.district], ["Season", r.season]]
      .filter(function(x){ return x[1]; }).map(function(x){ return "<dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") +
      "<dt>Camp choices</dt><dd>" + (list(s.camps).map(function(c){ return "<div>" + esc(c) + "</div>"; }).join("") || "—") + "</dd>";
    $("rq-declaration").textContent = s.declaration || "";
    $("rq-commitment").innerHTML = list(s.commitment).map(function(p){ return "<p>" + esc(p) + "</p>"; }).join("");
    $("rq-club").textContent = s.club || r.club || "the club";
    $("rq-agree").checked = false; $("rq-why").value = ""; show("rq-back", false); show("req-sign", true);
    padInit(); padClear();
    history.replaceState(null, "", "?" + (new URLSearchParams(location.search).has("preview") ? "preview&" : "") + "d=" + id);
    $("req-sign").scrollIntoView({ behavior: "smooth", block: "start" });
  }catch(e){ REQ = null; show("req-sign", false); msg("Could not open the request: " + e.message + ".", "err"); }
}

// ---------- signature au doigt ou à la souris ----------
function padInit(){
  if(PAD.ctx) return;
  const cv = $("rq-pad"), ctx = PAD.ctx = cv.getContext("2d");
  ctx.lineWidth = 4.5; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1b2a7a";
  const pos = function(e){ const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener("pointerdown", function(e){ e.preventDefault(); cv.setPointerCapture(e.pointerId); PAD.last = pos(e); });
  cv.addEventListener("pointermove", function(e){
    if(!PAD.last) return;
    const p = pos(e); ctx.beginPath(); ctx.moveTo(PAD.last[0], PAD.last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    PAD.len += Math.hypot(p[0] - PAD.last[0], p[1] - PAD.last[1]); PAD.last = p;
  });
  const end = function(){ PAD.last = null; reqReady(); };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
}
function padClear(){ const cv = $("rq-pad"); PAD.ctx.clearRect(0, 0, cv.width, cv.height); PAD.len = 0; PAD.last = null; reqReady(); }
function reqReady(){ $("rq-sign").disabled = !(REQ && PAD.len > 100 && $("rq-agree").checked); } // un simple point n'est pas une signature

function reqDone(title, text, extra){
  $("rq-done-title").textContent = title; $("rq-done-text").textContent = text;
  $("rq-notify").innerHTML = extra || ""; show("rq-notify", !!extra);
  show("req-sign", false); show("req-done", true); REQ = null; msg("", "info");
  $("req-done").scrollIntoView({ behavior: "smooth", block: "start" });
}
async function signRequest(){
  const r = REQ; if(!r) return;
  $("rq-sign").disabled = true;
  try{
    await API.transition(r.id, "club_signed", null, REQ_SHA, $("rq-pad").toDataURL("image/png"));
    await refreshAfterSign();
    reqDone("Thank you, both documents are signed", "Your signature will be placed on the application form and on the Commitment to Reciprocity of " + r.candidate_name + ". You have nothing to download or send back.",
      notifyHtml(r, "club_signed"));
  }catch(e){ msg("Not signed: " + e.message, "err"); reqReady(); }
}
async function sendBackRequest(){
  const r = REQ, why = $("rq-why").value.trim();
  if(!r) return;
  if(!why){ msg("Write what must be corrected: the candidate will read it.", "err"); $("rq-why").focus(); return; }
  try{
    await API.transition(r.id, "draft", why);
    await refreshAfterSign();
    reqDone("Sent back to the candidate", "Nothing has been signed. " + r.candidate_name + " can read your message in the vault, correct the file and ask you again. Let them know: the vault may not send them an e-mail.");
  }catch(e){ msg("Could not send back: " + e.message, "err"); }
}
async function refreshAfterSign(){ await loadRequests(); await loadDashboard(); }
