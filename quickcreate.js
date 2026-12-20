// ACTI-FORAGE GMAO PRO V2.6.6 — « ＋ Créer nouveau » directement depuis les listes de choix des formulaires.
(function(){
const NEW="__qc_new__";
// Listes liées à des fiches (création via le formulaire existant de la fiche)
const ENTITY={machine:"equipment",machineCode:"equipment",truckCode:"equipment",shovelCode:"equipment",machines:"equipment",clientId:"client",warehouse:"warehouse",toWarehouse:"warehouse"};
const ENT_LABEL={equipment:"＋ Nouvelle machine…",client:"＋ Nouveau client…",warehouse:"＋ Nouveau magasin…"};
// Listes de valeurs libres (partagées entre utilisateurs via Firestore : listOptions/<clé>)
const LIST_MAX={eqTypes:40,specialties:80,teams:80,costCats:60,prodUnits:20,tireDims:30};
const lists={};let pending=null,unsub=null;
const can=()=>typeof currentRole!=="undefined"&&(currentRole==="admin"||currentRole==="manager");
const esc2=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function enhance(sel){
  if(sel.dataset.qc||sel.disabled)return;
  const key=sel.dataset.qcList,ent=ENTITY[sel.name];
  if(!key&&!ent)return;
  if(!can())return;
  sel.dataset.qc="1";
  if(key)(lists[key]||[]).forEach(v=>{if(![...sel.options].some(o=>o.value===v||o.textContent===v))sel.appendChild(new Option(v,v));});
  if(!sel.options.length)sel.appendChild(new Option("— choisir —",""));
  sel.appendChild(new Option(key?"＋ Ajouter une valeur…":ENT_LABEL[ent],NEW));
  sel.dataset.qcPrev=String(Math.min(sel.selectedIndex,sel.options.length-2));
}

document.addEventListener("change",ev=>{
  const sel=ev.target;if(!(sel instanceof HTMLSelectElement)||!sel.dataset.qc)return;
  const chosen=[...sel.selectedOptions].some(o=>o.value===NEW);
  if(!chosen){sel.dataset.qcPrev=String(sel.selectedIndex);return;}
  ev.stopImmediatePropagation();
  if(sel.multiple)[...sel.options].forEach(o=>{if(o.value===NEW)o.selected=false;});
  else sel.selectedIndex=Math.max(0,Number(sel.dataset.qcPrev||0));
  startCreate(sel);
},true);

function startCreate(sel){
  const key=sel.dataset.qcList,ent=ENTITY[sel.name];
  if(key){askValue(sel,key);return;}
  pending={sel,kind:ent};
  try{
    if(ent==="equipment"){const pre={};if(sel.name==="truckCode")pre.designation="CAMION BENNE (AUTRE MARQUE)";if(sel.name==="shovelCode")pre.designation="PELLE HYDRAULIQUE";openEquipmentForm(null,pre);}
    else if(ent==="client")blClientModal();
    else mpAddWarehouse();
  }catch(ex){console.error(ex);pending=null;if(typeof notify==="function")notify("Création impossible depuis cette liste.");}
}

function addAndSelect(sel,value,label){
  if(!sel||!document.body.contains(sel))return;
  let o=[...sel.options].find(x=>x.value===value);
  if(!o){o=new Option(label,value);const nw=[...sel.options].find(x=>x.value===NEW);sel.insertBefore(o,nw||null);}
  if(sel.multiple)o.selected=true;else sel.value=value;
  sel.dataset.qcPrev=String(sel.selectedIndex);
  sel.dispatchEvent(new Event("change",{bubbles:true}));
}

window.addEventListener("qc:created",ev=>{
  const d=ev.detail||{};if(!pending||pending.kind!==d.kind)return;
  const sel=pending.sel;pending=null;addAndSelect(sel,d.value,d.label);
});

function askValue(sel,key){
  const max=LIST_MAX[key]||80;
  const m=document.createElement("div");m.className="modal-back";
  m.innerHTML=`<form class="modal" novalidate><h3>Nouvelle valeur</h3><div class="form-grid"><label class="wide">${esc2(sel.closest("label")?.firstChild?.textContent?.replace(/\s*\*\s*$/,"").trim()||"Valeur")} *<input name="v" required maxlength="${max}" autocomplete="off"></label></div><p class="form-error" role="alert"></p><div class="modal-actions"><button type="button" class="action ghost" data-qc-cancel>Annuler</button><button type="submit" class="action">Ajouter</button></div></form>`;
  document.body.appendChild(m);
  const form=m.querySelector("form"),err=m.querySelector(".form-error");
  m.addEventListener("click",e=>{if(e.target===m||e.target.closest("[data-qc-cancel]"))m.remove();});
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const v=form.elements.v.value.trim().replace(/\s+/g," ");
    if(!v){err.textContent="Saisissez une valeur.";return;}
    const exist=[...sel.options].find(o=>o.value!==NEW&&o.textContent.trim().toLowerCase()===v.toLowerCase());
    if(exist){m.remove();addAndSelect(sel,exist.value,exist.textContent);return;}
    const btn=form.querySelector('[type="submit"]');btn.disabled=true;err.textContent="";
    try{
      const A=window.ACTI_FIREBASE;
      await A.db.collection("listOptions").doc(key).set({values:firebase.firestore.FieldValue.arrayUnion(v),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:(A.auth.currentUser||{}).email||""},{merge:true});
      lists[key]=(lists[key]||[]).concat(v);
      if(typeof appendAudit==="function")appendAudit("CRÉATION","Listes de choix",key,null,{value:v},"Nouvelle valeur dans une liste de choix");
      m.remove();addAndSelect(sel,v,v);
    }catch(ex){console.error(ex);err.textContent=ex.code==="permission-denied"?"Action refusée : droits insuffisants ou règles Firestore non déployées.":"Ajout impossible : "+(ex.message||ex.code);btn.disabled=false;}
  });
  form.elements.v.focus();
}

function subscribe(){
  const A=window.ACTI_FIREBASE;if(!A||!A.auth||!A.db)return;
  A.auth.onAuthStateChanged(u=>{
    if(unsub){unsub();unsub=null;}
    Object.keys(lists).forEach(k=>delete lists[k]);
    if(!u)return;
    unsub=A.db.collection("listOptions").onSnapshot(s=>{s.docs.forEach(d=>{lists[d.id]=Array.isArray(d.data().values)?d.data().values:[];});},e=>console.error("listOptions",e));
  });
}

new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;(n.matches("select")?[n]:[...n.querySelectorAll("select")]).forEach(enhance);}}).observe(document.body,{childList:true,subtree:true});
subscribe();
})();
