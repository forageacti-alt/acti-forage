// Panneaux de filtres repliables : l'état (affiché / masqué) est conservé même quand la page se redessine.
const afState=(()=>{try{return JSON.parse(localStorage.getItem("acti-filter-collapsed")||"{}");}catch(e){return {};}})();
const afCls=key=>afState[key]?" collapsed":"";
const afBtn=key=>`<button type="button" class="mini af-toggle" data-af-toggle="${key}" aria-expanded="${afState[key]?"false":"true"}">${afState[key]?"▾ Afficher les filtres":"▴ Masquer les filtres"}</button>`;
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-af-toggle]");if(!b)return;
  const key=b.dataset.afToggle,panel=b.closest(".af-collapsible");if(!panel)return;
  const hide=!panel.classList.contains("collapsed");
  panel.classList.toggle("collapsed",hide);afState[key]=hide;
  b.setAttribute("aria-expanded",hide?"false":"true");
  b.textContent=hide?"▾ Afficher les filtres":"▴ Masquer les filtres";
  try{localStorage.setItem("acti-filter-collapsed",JSON.stringify(afState));}catch(err){}
});
// ===== Utilitaires communs V2.3.1 (chargés en premier) =====
const APP_VERSION="2.4.1";
function localISODate(d){d=d||new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function sinceISO(days){const d=new Date();d.setDate(d.getDate()-days);return localISODate(d);}
// Cellule CSV : neutralise les formules (=, +, -, @) pour éviter l'injection dans Excel/Sheets.
function csvQ(v){if(typeof v==="number"&&Number.isFinite(v))return '"'+String(v)+'"';let s=String(v==null?"":v);if(/^[=+\-@\t\r]/.test(s)&&!/^-?\d+([.,]\d+)?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
// Écriture « append-only » tolérante au hors-ligne : renvoie "ok" (confirmée par le serveur) ou "queued" (en file d'attente locale).
async function saveOrQueue(promise,ms){
  const r=await Promise.race([promise.then(()=>"ok"),new Promise(res=>setTimeout(()=>res("queued"),ms||4000))]);
  if(r==="queued")promise.catch(err=>notify("Une saisie en attente a été refusée par le serveur : "+(err.code||err.message)));
  return r;
}
function voidStyle(x){return x.voided?' style="opacity:.55;text-decoration:line-through"':'';}
function voidInfo(x){return x.voided?'<br><small>ANNULÉ : '+esc(x.voidReason||"")+'</small>':'';}
function voidBtn(col,x,label){return (x.voided||!(currentRole==="admin"||currentRole==="manager"))?"":'<button type="button" class="mini danger" data-void="'+col+'" data-id="'+esc(x.id)+'" data-label="'+esc(label||x.id)+'">Annuler</button>';}
function queuedMessage(){return navigator.onLine?"Saisie en attente de confirmation du serveur.":"Enregistré hors-ligne : envoi automatique au retour du réseau.";}
// Module Parc machines : lecture/écriture Cloud Firestore (collection "equipment") + rôles.
const ROLES={admin:"Administrateur",manager:"Responsable maintenance",technician:"Technicien"};
const ROLE_PAGES={
  admin:null, // toutes les pages
  manager:["dashboard","equipment","vehicledocs","maintenance","workorders","breakdowns","tickets","inspections","parts","fuel","fueltanks","fuelreceipts","tires","technicians","operators","shift","operations","haulage","billing","pilotage","reports","audit"],
  technician:["dashboard","equipment","vehicledocs","maintenance","workorders","breakdowns","tickets","inspections","parts","fuel","fuelreceipts","tires","shift","operations","haulage","pilotage"]
};
const EQ_TYPES=["CAMION CATERPILLAR 777","CAMION BENNE (AUTRE MARQUE)","PELLE HYDRAULIQUE","FOREUSE","BULLDOZER","CHARGEUSE","COMPRESSEUR","VÉHICULE LÉGER","GROUPE ÉLECTROGÈNE","NIVELEUSE","AUTRE"];
const EQ_STATES=["Opérationnelle","En maintenance","En panne"];
const EQ_TAG={"Opérationnelle":"good","En maintenance":"warn","En panne":"bad"};
const EQ_IMG={FOREUSE:"machine-drill.jpg","PELLE HYDRAULIQUE":"machine-excavator.jpg",BULLDOZER:"machine-dozer.jpg",COMPRESSEUR:"machine-compressor.jpg","CAMION CATERPILLAR 777":"machine-dozer.jpg","CAMION BENNE (AUTRE MARQUE)":"machine-dozer.jpg",CHARGEUSE:"machine-excavator.jpg",NIVELEUSE:"machine-dozer.jpg","GROUPE ÉLECTROGÈNE":"machine-compressor.jpg","VÉHICULE LÉGER":"machine-dozer.jpg"};
let currentRole=null,parc=[],parcUnsub=null,parcError="",currentPage="dashboard";

function canPage(page){const p=ROLE_PAGES[currentRole];return p===null||(p&&p.includes(page));}
function canWriteParc(){return currentRole==="admin"||currentRole==="manager";}
function eqImage(t){return EQ_IMG[t]||"logo-acti-forage.png";}
function pct(n,t){return t?(n/t*100).toFixed(1).replace(".",","):"0";}

function startParc(){
  stopParc();
  parcError="";
  parcUnsub=window.ACTI_FIREBASE.db.collection("equipment").orderBy("code").onSnapshot(snap=>{
    parc=snap.docs.map(d=>({id:d.id,...d.data()}));parcError="";refreshParcViews();
  },err=>{
    console.error("Firestore equipment:",err);
    parcError=err.code==="permission-denied"?"Accès refusé par les règles Firestore. Vérifiez que les règles sont déployées et que votre rôle est défini.":"Lecture impossible : "+(err.message||err.code);
    refreshParcViews();
  });
}
function stopParc(){if(parcUnsub){parcUnsub();parcUnsub=null;}parc=[];}
function refreshParcViews(){if(currentPage==="dashboard"||currentPage==="equipment")render(currentPage);}

function parcStats(){
  const t=parc.length,ok=parc.filter(e=>e.etat==="Opérationnelle").length,mt=parc.filter(e=>e.etat==="En maintenance").length,pn=parc.filter(e=>e.etat==="En panne").length;
  const cat={Foreuses:0,Pelles:0,Camions:0,Dozers:0,Autres:0};
  parc.forEach(e=>{if(e.designation.includes("FOREUSE"))cat.Foreuses++;else if(e.designation.includes("PELLE"))cat.Pelles++;else if(e.designation.includes("CAMION"))cat.Camions++;else if(e.designation.includes("DOZER")||e.designation.includes("BULLDOZER"))cat.Dozers++;else cat.Autres++;});
  return {t,ok,mt,pn,cat};
}
function donutGradient(parts,total){
  if(!total)return "#e3e9f0";
  let acc=0;return "conic-gradient("+parts.map(([c,n])=>{const s=acc;acc+=n/total*100;return `${c} ${s}% ${acc}%`;}).join(",")+")";
}

function renderEquipment(){
  const w=canWriteParc();
  const rows=parc.map(e=>`<tr data-id="${esc(e.id)}" data-state="${esc(e.etat||"")}" data-site="${esc(e.site||"")}" data-type="${esc(e.designation||"")}"><td class="eq-photo"><button type="button" class="eq-thbtn" data-ph-open="eq" data-id="${esc(e.id)}" title="Agrandir la photo"><img class="eq-th" src="${e.photos&&e.photos[0]?e.photos[0].thumb:eqImage(e.designation)}" alt="${esc(e.designation)}"></button></td><td><b>${esc(e.code)}</b></td><td>${esc(e.designation)}</td><td>${esc(e.marque)} ${esc(e.modele)}</td><td>${esc(e.categorie)}</td><td>${esc(e.site)}</td><td>${e.compteur!=null&&e.compteur!==""?esc(Number(e.compteur).toLocaleString("fr-FR"))+" "+esc(e.compteurUnite||"h"):"—"}</td><td><span class="tag ${EQ_TAG[e.etat]||""}">${esc(e.etat)}</span></td>${w?`<td class="row-actions"><button type="button" class="mini" data-eq-edit="${esc(e.id)}">Modifier</button>${currentRole==="admin"?`<button type="button" class="mini danger" data-eq-del="${esc(e.id)}">Supprimer</button>`:""}</td>`:""}</tr>`).join("");
  const cols=["Photo","Code","Type","Marque / modèle","Catégorie","Site","Compteur","État"].concat(w?["Actions"]:[]);
  const body=parcError?`<tr><td class="empty" colspan="${cols.length}">${esc(parcError)}</td></tr>`
    :rows||`<tr><td class="empty" colspan="${cols.length}">Aucune machine enregistrée.${w?" Cliquez sur « + Ajouter » pour créer la première.":""}</td></tr>`;
  const sites=[...new Set(parc.map(e=>e.site).filter(Boolean))].sort(),types=[...new Set(parc.map(e=>e.designation).filter(Boolean))].sort();
  content.innerHTML=`<div class="panel-head"><div><h2>Parc machines</h2><small>Registre des équipements du parc ACTI-FORAGE (${parc.length} machine${parc.length>1?"s":""}).</small></div></div>
  <section class="panel advanced-filter-panel af-collapsible${afCls("parc")}"><div class="advanced-filter-title"><b>⌕ Filtres avancés du parc</b><span class="af-actions">${afBtn("parc")}<button class="mini" type="button" id="eq-filter-reset">Réinitialiser</button></span></div><div class="advanced-filter-grid">
  <label>Recherche globale<input class="search" id="search" placeholder="Code, marque, modèle, série…"></label>
  <label>Type d'engin<select id="eq-type"><option value="">Tous les types</option>${types.map(v=>`<option>${esc(v)}</option>`).join("")}</select></label>
  <label>État<select id="eq-state"><option value="">Tous les états</option>${EQ_STATES.map(v=>`<option>${esc(v)}</option>`).join("")}</select></label>
  <label>Site / affectation<select id="eq-site"><option value="">Tous les sites</option>${sites.map(v=>`<option>${esc(v)}</option>`).join("")}</select></label></div></section>
  <div class="toolbar">${w?'<button class="action" data-action="eq-add" type="button">+ Ajouter</button>':""}<button class="action" data-action="eq-export" type="button">Exporter (CSV)</button></div><div class="table-wrap"><table id="table"><thead><tr>${cols.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
  const applyEqFilters=()=>{const q=document.getElementById("search").value.toLowerCase(),type=document.getElementById("eq-type").value,state=document.getElementById("eq-state").value,site=document.getElementById("eq-site").value;document.querySelectorAll("#table tbody tr[data-id]").forEach(r=>{const matchText=r.textContent.toLowerCase().includes(q);r.hidden=!(matchText&&(!type||r.dataset.type===type)&&(!state||r.dataset.state===state)&&(!site||r.dataset.site===site));});};
  ["search","eq-type","eq-state","eq-site"].forEach(id=>document.getElementById(id).addEventListener(id==="search"?"input":"change",applyEqFilters));
  document.getElementById("eq-filter-reset").addEventListener("click",()=>{["search","eq-type","eq-state","eq-site"].forEach(id=>document.getElementById(id).value="");applyEqFilters();});
}

function exportParc(){
  if(!parc.length){notify("Aucune machine à exporter.");return;}
  const cols=[["code","Code"],["designation","Type"],["categorie","Catégorie"],["marque","Marque"],["modele","Modèle"],["serie","N° de série"],["site","Site"],["compteur","Compteur (h)"],["etat","État"],["notes","Notes"]];
  const q=v=>csvQ(v);
  const csv="\ufeff"+[cols.map(c=>q(c[1])).join(";")].concat(parc.map(e=>cols.map(c=>q(e[c[0]])).join(";"))).join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download="parc-machines-"+localISODate()+".csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function openEquipmentForm(id,pre){
  const e=id?parc.find(x=>x.id===id):null;
  if(id&&!e)return;
  const opt=(list,v)=>list.map(o=>`<option${o===v?" selected":""}>${esc(o)}</option>`).join("");
  const f=(k,l,type="text",extra="")=>`<label>${l}<input name="${k}" type="${type}" value="${esc(e?e[k]:"")}" ${extra}></label>`;
  const m=document.createElement("div");m.className="modal-back";m.id="eq-modal";
  m.innerHTML=`<form class="modal" novalidate><h3>${e?"Modifier la machine":"Nouvelle machine"}</h3><div class="form-grid">
  ${f("code","Code *","text",'required maxlength="30" placeholder="ACTI-009"'+(e?" readonly":""))}
  <label>Type *<select name="designation" data-qc-list="eqTypes">${opt(EQ_TYPES,e?e.designation:((pre&&pre.designation)||"FOREUSE"))}</select></label>
  ${f("categorie","Catégorie","text",'maxlength="60" placeholder="Forage, Terrassement…"')}
  ${f("marque","Marque","text",'maxlength="60"')}${f("modele","Modèle","text",'maxlength="60"')}${f("serie","N° de série","text",'maxlength="60"')}
  ${f("site","Site / affectation","text",'maxlength="80"')}<label>Unité du compteur<select name="compteurUnite"><option value="h"${(e?.compteurUnite||"h")==="h"?" selected":""}>Heures (h)</option><option value="km"${e?.compteurUnite==="km"?" selected":""}>Kilomètres (km)</option></select></label>${f("compteur","Relevé compteur","number",'min="0" step="0.1"')}
  <label>État *<select name="etat">${opt(EQ_STATES,e?e.etat:"Opérationnelle")}</select></label>
  ${phBlock("Photos de la machine (3 max)")}
  <label class="wide">Notes<textarea name="notes" maxlength="500" rows="2">${esc(e?e.notes:"")}</textarea></label></div>
  <p class="form-error" id="eq-error" role="alert"></p>
  <div class="modal-actions"><button type="button" class="action ghost" data-eq-cancel>Annuler</button><button type="submit" class="action">Enregistrer</button></div></form>`;
  document.body.appendChild(m);
  const form=m.querySelector("form"),err=m.querySelector("#eq-error");
  const ph=phBind(form,e&&e.photos,3);
  m.addEventListener("click",ev=>{if(ev.target===m||ev.target.closest("[data-eq-cancel]"))m.remove();});
  form.addEventListener("submit",async ev=>{
    ev.preventDefault();
    if(ph&&ph.busy()){err.textContent="Une photo est en cours de traitement, patientez un instant.";return;}
    const d=Object.fromEntries(new FormData(form).entries());
    d.code=(d.code||"").trim().toUpperCase();
    if(!d.code){err.textContent="Le code est obligatoire.";return;}
    if(!/^[A-Z0-9][A-Z0-9._-]*$/.test(d.code)){err.textContent="Code invalide : lettres, chiffres, point, tiret uniquement (ex. ACTI-009).";return;}
    if(!e&&parc.some(x=>x.code===d.code)){err.textContent="Ce code existe déjà.";return;}
    const doc={code:d.code,designation:d.designation,categorie:(d.categorie||"").trim(),marque:(d.marque||"").trim(),modele:(d.modele||"").trim(),serie:(d.serie||"").trim(),site:(d.site||"").trim(),compteurUnite:d.compteurUnite||"h",notes:(d.notes||"").trim(),etat:d.etat,
      compteur:d.compteur===""||d.compteur==null?null:Number(d.compteur),
      updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:(window.ACTI_FIREBASE.auth.currentUser||{}).email||""};
    if(doc.compteur!==null&&(!isFinite(doc.compteur)||doc.compteur<0)){err.textContent="Compteur invalide.";return;}
    if(e&&doc.compteur!==null&&e.compteur!=null&&doc.compteur<Number(e.compteur)&&currentRole!=="admin"){err.textContent="Le compteur ne peut pas diminuer (relevé précédent : "+e.compteur+"). Seul un administrateur peut corriger une erreur.";return;}
    const btn=form.querySelector('[type="submit"]');btn.disabled=true;err.textContent="";
    try{
      if(ph)doc.photos=await phSave(ph,"equipment");
      const ref=window.ACTI_FIREBASE.db.collection("equipment").doc(e?e.id:d.code);
      if(e){await ref.update(doc);await appendAudit("MODIFICATION","Parc machines",e.code,phAudit(e),phAudit(doc),"Modification d’équipement");}else{doc.createdAt=doc.updatedAt;await ref.set(doc);await appendAudit("CRÉATION","Parc machines",doc.code,null,phAudit(doc),"Création d’équipement");window.dispatchEvent(new CustomEvent("qc:created",{detail:{kind:"equipment",value:doc.code,label:doc.code+" — "+doc.designation}}));}
      m.remove();notify(e?"Machine modifiée.":"Machine ajoutée.");
    }catch(ex){console.error(ex);err.textContent=ex.code==="permission-denied"?"Action refusée : droits insuffisants.":"Enregistrement impossible : "+(ex.message||ex.code);btn.disabled=false;}
  });
  form.querySelector("input:not([readonly])").focus();
}

async function deleteEquipment(id){
  const e=parc.find(x=>x.id===id);if(!e)return;
  if(!confirm("Supprimer définitivement la machine "+e.code+" ?"))return;
  try{await window.ACTI_FIREBASE.db.collection("equipment").doc(id).delete();await phDeleteAll(e.photos);await appendAudit("SUPPRESSION","Parc machines",e.code,phAudit(e),null,"Suppression d’équipement");notify("Machine supprimée.");}
  catch(ex){console.error(ex);notify(ex.code==="permission-denied"?"Suppression refusée : droits insuffisants.":"Suppression impossible.");}
}

document.addEventListener("click",ev=>{
  const a=ev.target.closest("[data-action]")?.dataset.action;
  if(a==="eq-add"&&canWriteParc())openEquipmentForm();
  if(a==="eq-export")exportParc();
  const ed=ev.target.closest("[data-eq-edit]");if(ed&&canWriteParc())openEquipmentForm(ed.dataset.eqEdit);
  const del=ev.target.closest("[data-eq-del]");if(del&&currentRole==="admin")deleteEquipment(del.dataset.eqDel);
});
document.addEventListener("keydown",ev=>{if(ev.key==="Escape"){const m=document.getElementById("eq-modal");if(m)m.remove();}});
