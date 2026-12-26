// club-sheet.js — signature du président de club (coffre) : fiche de signature et insertion de la signature.
// La fiche est tout ce que le président lit : nom du candidat, club, district, année, camps choisis, déclaration du club
// et texte du Commitment. Elle est tirée du ZIP dans le navigateur du candidat et ne dépend que de lui : au district, la
// refaire à partir du dossier complet doit redonner exactement la fiche signée, sinon la signature n'est pas insérée.
// Chargé par yce_vault.html ; utilise zip.js, xlsx.js, docx.js, signatures.js et club-signing.js (portée globale commune).
"use strict";
const SHEET_NAME = "signing_sheet.json";
function zipBase(n){ return n.split("/").pop(); }
function u8buf(u8){ return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength); }
function findAf(entries){ return entries.find(function(e){ return /\.xlsx$/i.test(zipBase(e.name)); }); }
function findCommitment(entries){ return entries.find(function(e){ return /^Commitment.*\.docx$/i.test(zipBase(e.name)); }); }
function partText(entries, name){
  const e = entries.find(function(x){ return x.name === name; });
  return e ? new TextDecoder().decode(e.data) : null;
}
// « signed » : le club a déjà signé (autre méthode) ; « open » : emplacement prêt ; « none » : aucun emplacement
function clubSlot(doc){ return /SIGSLOT_CLUB/.test(doc) ? "open" : /r:embed="rIdSigC(lub)?"/.test(doc) ? "signed" : "none"; }

// dossier complet (ZIP du formulaire) -> texte JSON de la fiche, toujours identique pour un même contenu
async function buildClubSheet(zipBuf){
  const budget = zipBudget(); // partagé entre le ZIP et les documents Office qu'il contient
  const entries = await unzip(zipBuf, budget);
  const af = findAf(entries), cm = findCommitment(entries);
  if(!af) throw new Error("no application form (.xlsx) in the ZIP");
  const book = await unzip(u8buf(af.data), budget);
  const xml = partText(book, "xl/worksheets/sheet1.xml");
  if(xml === null) throw new Error("the application form has no worksheet");
  const sst = parseShared(book), v = function(ref){ return String(getCellValue(xml, sst, ref) || "").replace(/\s+/g, " ").trim(); };
  const text = [];
  if(cm){ // absent : la fiche reste incomplète, et la base refuse l'envoi d'un dossier sans Commitment
    let doc = null;
    try{ doc = partText(await unzip(u8buf(cm.data), budget), "word/document.xml"); }catch(e){}
    if(doc === null) throw new Error("the Commitment to Reciprocity in this ZIP cannot be read");
    if(clubSlot(doc) === "none") throw new Error("the Commitment in this ZIP has no place for the club signature: generate the file again with the online form");
    const re = /<w:p[ >][\s\S]*?<\/w:p>/g; let m;
    while((m = re.exec(doc))){
      const t = decodeEnt((m[0].match(/<w:t(?: [^>]*)?>[\s\S]*?<\/w:t>/g) || []).map(function(x){ return x.replace(/<[^>]+>/g, ""); }).join("")).trim();
      if(t) text.push(t);
    }
  }
  const camps = [];
  ["10", "11", "12"].forEach(function(n){ const c = v("N" + n), k = v("AC" + n); if(c || k) camps.push([c, k].filter(Boolean).join(" — ")); });
  return JSON.stringify({ v: 1, name: [v("S16"), v("F16")].filter(Boolean).join(" "), club: v("F67"), representative: v("H68"),
    district: [v("AB1"), v("AF1")].filter(Boolean).join(" "), year: v("Q1"), camps: camps, declaration: v("A73"), commitment: text });
}

// dossier complet + image de la signature -> même ZIP, avec le formulaire et le Commitment signés par le club.
// Vérifie sur les fichiers produits que la signature y est : jamais un dossier annoncé signé qui ne l'est pas.
async function insertClubSignature(zipBuf, png, signedAt){
  const budget = zipBudget(), entries = await unzip(zipBuf, budget);
  const af = findAf(entries), cm = findCommitment(entries);
  if(!af || !cm) throw new Error("the application form or the Commitment is missing from the ZIP");
  const d = new Date(signedAt), day = String(d.getDate()).padStart(2, "0") + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + d.getFullYear();
  Object.keys(SIGS).forEach(function(k){ delete SIGS[k]; });
  SIGS.club = { row: 130, ink: true, dateRef: "AB130", cv: { toDataURL: function(){ return png; } } };
  try{
    const book = await unzip(u8buf(af.data), budget);
    const sheet = book.find(function(e){ return e.name === "xl/worksheets/sheet1.xml"; });
    if(!sheet) throw new Error("the application form has no worksheet");
    sheet.data = new TextEncoder().encode(setCell(new TextDecoder().decode(sheet.data), "AB130", day));
    addSignatures(book);
    if(!/r:embed="rIdSig_club"/.test(partText(book, "xl/drawings/drawing1.xml") || "")) throw new Error("the application form has no place for the signature");
    af.data = new Uint8Array(await (await buildZip(book)).arrayBuffer());
    const slot = clubSlot(partText(await unzip(u8buf(cm.data), budget), "word/document.xml") || "");
    if(slot === "none") throw new Error("the Commitment has no place for the club signature");
    if(slot === "open"){
      COMMIT_FILE.buf = u8buf(cm.data);
      cm.data = new Uint8Array(await (await signCommitmentFile()).arrayBuffer());
      if(clubSlot(partText(await unzip(u8buf(cm.data), budget), "word/document.xml") || "") !== "signed") throw new Error("the signature could not be added to the Commitment");
    }
  }finally{ delete SIGS.club; COMMIT_FILE.buf = null; }
  return buildZip(entries, "application/zip");
}
