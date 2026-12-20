// Modules Pannes et Ordres de travail : Cloud Firestore, numérotation automatique, droits par rôle.
const TAGS={"Résolue":"good","Terminé":"good","Basse":"good","En cours":"warn","Moyenne":"warn","Haute":"bad","Critique":"bad","Annulé":"","Déclarée":"bad","À diagnostiquer":"warn","Planifié":"","Préventive":"good","Corrective":"bad","Prédictive":"warn","Améliorative":"","Inspection":"","Valide":"good","Expire bientôt":"warn","Expiré":"bad","Sans échéance":"","Actif":"good","Inactif":"","OK":"good","Niveau bas":"warn","Stock négatif":"bad","Réception (livraison)":"good","Ajustement jauge (+)":"warn","Ajustement jauge (-)":"warn"};
const today=()=>localISODate();
const fmtDate=v=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split("-").reverse().join("/"):(v||"—");
const parcCodes=()=>parc.map(e=>e.code);

// V2.7.0 : tanks de carburant. Stock = stock initial + réceptions/ajustements (+) − ajustements (−) − ravitaillements liés au tank.
const FUEL_RCV="Réception (livraison)",FUEL_ADJ_P="Ajustement jauge (+)",FUEL_ADJ_M="Ajustement jauge (-)";
const fmtL=v=>v===undefined||v===null||v===""||isNaN(Number(v))?"—":Number(v).toLocaleString("fr-FR",{maximumFractionDigits:1});
const fuelTankNames=()=>(crudState.fueltanks?.items||[]).filter(t=>t.status!=="Inactif").map(t=>t.name).filter(Boolean).sort();
const fuelRelated=p=>p==="fuel"||p==="fueltanks"||p==="fuelreceipts";
function fuelRecompute(){
  const tanks=crudState.fueltanks?.items||[],rc=crudState.fuelreceipts?.items||[],lg=crudState.fuel?.items||[];
  tanks.forEach(t=>{
    let s=Number(t.openingStock||0);
    rc.forEach(r=>{if(r.tank!==t.name)return;const q=Number(r.quantity||0);s+=r.type===FUEL_ADJ_M?-q:q;});
    lg.forEach(f=>{if(f.tank===t.name&&(f.unit||"L")==="L")s-=Number(f.quantity||0);});
    s=Math.round(s*10)/10;
    const cap=Number(t.capacity||0),min=Number(t.minLevel||0);
    t.stock=s;t.fillPct=cap>0?Math.round(Math.max(0,s)/cap*100)+" %":"—";
    t.level=s<0?"Stock négatif":(min>0&&s<=min?"Niveau bas":"OK");
  });
}
function fuelTankPanel(){
  const tanks=(crudState.fueltanks?.items||[]).filter(t=>t.status!=="Inactif");
  if(!tanks.length)return `<section class="panel tank-panel"><div class="panel-head"><div><h3>⛽ Tanks de carburant</h3><small>Aucun tank enregistré. Créez vos tanks dans « Tanks carburant » pour suivre le stock.</small></div></div></section>`;
  const total=tanks.reduce((s,t)=>s+Number(t.stock||0),0);
  const cards=tanks.map(t=>{
    const cap=Number(t.capacity||0),pct=cap>0?Math.max(0,Math.min(100,Number(t.stock||0)/cap*100)):0;
    const cls=t.level==="Stock négatif"?"bad":t.level==="Niveau bas"?"warn":"good";
    return `<div class="tank-card ${cls}"><div class="tank-top"><b>${esc(t.name)}</b><span class="tag ${cls==="good"?"good":cls}">${esc(t.level)}</span></div><small>${esc([t.site,t.product||"Diesel"].filter(Boolean).join(" · "))}</small><div class="tank-bar"><i style="width:${pct}%"></i></div><div class="tank-nums"><strong>${fmtL(t.stock)} L</strong><small>sur ${fmtL(cap)} L · ${Math.round(pct)} %</small></div></div>`;
  }).join("");
  return `<section class="panel tank-panel"><div class="panel-head"><div><h3>⛽ Tanks de carburant</h3><small>Stock total : <b>${fmtL(total)} L</b> · calculé automatiquement (stock initial + réceptions − ravitaillements)</small></div></div><div class="tank-grid">${cards}</div></section>`;
}
const MAINT_TYPES=["Préventive","Corrective","Prédictive","Améliorative","Inspection"];
const VD_TYPES=["Assurance","Carte grise","Visite technique","Vignette / taxe","Permis / autorisation d'exploiter","Contrôle réglementaire","Contrat de location","Autre"];
const VD_WARN_DAYS=30;
const fmtDays=v=>v===undefined||v===null?"—":(v<0?"Expiré depuis "+(-v)+" j":v+" j");
const docValidity=date=>{
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return {n:undefined,v:"Sans échéance"};
  const t0=new Date();t0.setHours(0,0,0,0);
  const n=Math.round((new Date(date+"T00:00:00")-t0)/864e5);
  return {n,v:n<0?"Expiré":n<=VD_WARN_DAYS?"Expire bientôt":"Valide"};
};
function vdRecompute(){
  const st=crudState.vehicledocs;
  if(st){
    st.items.forEach(d=>{const r=docValidity(d.expiryDate);d.daysLeft=r.n;d.validity=r.v;});
    st.items.sort((a,b)=>String(a.expiryDate||"9999-99-99").localeCompare(String(b.expiryDate||"9999-99-99")));
  }
  (crudState.operators?.items||[]).forEach(o=>{
    const p=docValidity(o.licenseExpiry),m=docValidity(o.medicalExpiry);
    o.licenseDays=p.n;o.licenseValidity=o.licenseExpiry?p.v:"—";
    o.medicalDays=m.n;o.medicalValidity=o.medicalExpiry?m.v:"—";
  });
}
function opAlerts(){
  return (crudState.operators?.items||[]).filter(o=>o.status!=="Inactif").flatMap(o=>[["Permis",o.licenseValidity,o.licenseDays],["Visite médicale",o.medicalValidity,o.medicalDays]].filter(x=>x[1]==="Expiré"||x[1]==="Expire bientôt").map(x=>({name:o.name,what:x[0],v:x[1],n:x[2]})));
}
function opPanel(){
  const al=opAlerts(),exp=al.filter(x=>x.v==="Expiré"),soon=al.filter(x=>x.v==="Expire bientôt");
  const line=(l,cls)=>l.length?`<p class="vd-line ${cls}">${l.slice(0,8).map(x=>`<b>${esc(x.name)}</b> · ${esc(x.what)} (${esc(fmtDays(x.n))})`).join(" — ")}${l.length>8?" — …":""}</p>`:"";
  return `<section class="panel vd-panel"><div class="panel-head"><div><h3>Permis & visites médicales</h3><small><span class="tag bad">${exp.length} expiré(s)</span> <span class="tag warn">${soon.length} à renouveler sous ${VD_WARN_DAYS} j</span> · conducteurs actifs uniquement</small></div></div>${line(exp,"bad")}${line(soon,"warn")}${al.length?"":'<p class="vd-line"><small>Aucune échéance à surveiller. Renseignez le permis et la visite médicale dans la fiche de chaque conducteur.</small></p>'}</section>`;
}
function vdPanel(){
  const it=crudState.vehicledocs?.items||[];
  const exp=it.filter(d=>d.validity==="Expiré"),soon=it.filter(d=>d.validity==="Expire bientôt"),ok=it.filter(d=>d.validity==="Valide"||d.validity==="Sans échéance");
  const withDocs=new Set(it.map(d=>d.machine)),without=(typeof parc!=="undefined"?parc:[]).map(e=>e.code).filter(c=>c&&!withDocs.has(c));
  const line=(l,cls)=>l.length?`<p class="vd-line ${cls}">${l.slice(0,6).map(d=>`<b>${esc(d.machine)}</b> · ${esc(d.docType)} (${esc(fmtDays(d.daysLeft))})`).join(" — ")}${l.length>6?" — …":""}</p>`:"";
  return `<section class="panel vd-panel"><div class="panel-head"><div><h3>Suivi des documents</h3><small><span class="tag bad">${exp.length} expiré(s)</span> <span class="tag warn">${soon.length} à renouveler sous ${VD_WARN_DAYS} j</span> <span class="tag good">${ok.length} valide(s)</span></small></div></div>${line(exp,"bad")}${line(soon,"warn")}${without.length?`<p class="vd-line"><small>Machines sans aucun document enregistré : ${esc(without.slice(0,12).join(", "))}${without.length>12?"…":""}</small></p>`:""}</section>`;
}
const CRUD={
 breakdowns:{
  collection:"breakdowns",photos:true,counter:"breakdowns",prefix:"PAN",title:"Pannes",sub:"Déclarations, diagnostics et résolution des incidents.",noun:"panne",
  statusField:"statut",statuses:["Déclarée","À diagnostiquer","En cours","Résolue"],filters:{priority:true,machine:true},
  create:["admin","manager","technician"],edit:["admin","manager","technician"],del:["admin"],
  fields:[
   {k:"machine",l:"Machine *",t:"select",opts:parcCodes,req:true},
   {k:"incident",l:"Incident *",t:"text",req:true,max:150,wide:true},
   {k:"priorite",l:"Priorité *",t:"select",opts:["Basse","Moyenne","Haute","Critique"],def:"Moyenne"},
   {k:"statut",l:"Statut *",t:"select",opts:["Déclarée","À diagnostiquer","En cours","Résolue"],def:"Déclarée"},
   {k:"dateDeclaration",l:"Date de déclaration",t:"date",def:today},
   {k:"diagnostic",l:"Diagnostic / cause",t:"textarea",max:500,wide:true},
   {k:"meterAtFailure",l:"Compteur à la panne (h)",t:"number"},
   {k:"downtimeHours",l:"Durée d'immobilisation (h)",t:"number"},
   {k:"notes",l:"Notes",t:"textarea",max:500,wide:true}],
  cols:[["ref","Référence"],["machine","Machine"],["incident","Incident"],["priorite","Priorité",1],["dateDeclaration","Date",0,fmtDate],["statut","Statut",1]]
 },
 workorders:{
  collection:"workorders",photos:true,counter:"workorders",prefix:"OT",title:"Ordres de travail",sub:"Création et suivi des travaux de maintenance.",noun:"ordre de travail",
  statusField:"statut",statuses:["Planifié","En cours","Terminé","Annulé"],filters:{priority:true,machine:true,type:true},
  create:["admin","manager"],edit:["admin","manager","technician"],del:["admin"],
  techFields:["statut","notes"], // un technicien ne modifie que ces champs
  fields:[
   {k:"machine",l:"Machine *",t:"select",opts:parcCodes,req:true},
   {k:"travail",l:"Travail à réaliser *",t:"text",req:true,max:150,wide:true},
   {k:"type",l:"Type de maintenance",t:"select",opts:MAINT_TYPES,def:"Préventive"},
   {k:"priorite",l:"Priorité",t:"select",opts:["Basse","Moyenne","Haute","Critique"],def:"Moyenne"},
   {k:"responsable",l:"Responsable",t:"text",max:80},
   {k:"dateEcheance",l:"Échéance",t:"date"},
   {k:"statut",l:"Statut *",t:"select",opts:["Planifié","En cours","Terminé","Annulé"],def:"Planifié"},
   {k:"notes",l:"Notes",t:"textarea",max:500,wide:true}],
  cols:[["ref","Référence"],["machine","Machine"],["travail","Travail"],["type","Type",1],["responsable","Responsable"],["dateEcheance","Échéance",0,fmtDate],["priorite","Priorité",1],["statut","Statut",1]]
 },
 fuel:{
  collection:"fuelLogs",counter:"fuelLogs",prefix:"CARB",title:"Carburant & lubrifiants",sub:"Ravitaillements, consommation et suivi par équipement.",noun:"ravitaillement",filters:{machine:true},statusField:"product",statuses:["Diesel","Huile moteur","Huile hydraulique","Liquide de refroidissement","Graisse"],create:["admin","manager","technician"],edit:["admin","manager"],del:["admin"],
  fields:[{k:"date",l:"Date *",t:"date",def:today,req:true},{k:"machine",l:"Machine *",t:"select",opts:parcCodes,req:true},{k:"product",l:"Produit *",t:"select",opts:["Diesel","Huile moteur","Huile hydraulique","Liquide de refroidissement","Graisse"],req:true},{k:"tank",l:"Tank source (déduit du stock)",t:"select",opts:fuelTankNames,blank:true},{k:"quantity",l:"Quantité *",t:"number",req:true},{k:"unit",l:"Unité",t:"select",opts:["L","kg","unité"],def:"L"},{k:"meter",l:"Compteur (h/km)",t:"number"},{k:"operator",l:"Conducteur / demandeur",t:"text",max:80},{k:"supplier",l:"Fournisseur / station",t:"text",max:100},{k:"unitCost",l:"Prix unitaire (GNF par unité)",t:"number"},{k:"notes",l:"Observations",t:"textarea",max:300,wide:true}],
  cols:[["ref","Référence"],["date","Date",0,fmtDate],["machine","Machine"],["product","Produit"],["tank","Tank"],["quantity","Quantité (L)"],["meter","Compteur"],["operator","Conducteur"]]
 },
 fueltanks:{
  collection:"fuelTanks",counter:"fuelTanks",prefix:"TANK",title:"Tanks carburant",sub:"Cuves de stockage : capacité, stock actuel et seuil d'alerte.",noun:"tank",filters:{},statusField:"status",statuses:["Actif","Inactif"],create:["admin","manager"],edit:["admin","manager"],del:["admin"],
  fields:[{k:"name",l:"Nom du tank * (ne plus modifier après usage)",t:"text",max:80,req:true},{k:"site",l:"Site / emplacement",t:"text",max:100},{k:"product",l:"Produit",t:"select",opts:["Diesel","Essence","Autre"],def:"Diesel"},{k:"capacity",l:"Capacité (L) *",t:"number",req:true},{k:"openingStock",l:"Stock initial (L) — 0 si vide",t:"number"},{k:"minLevel",l:"Seuil d'alerte (L)",t:"number"},{k:"status",l:"Statut",t:"select",opts:["Actif","Inactif"],def:"Actif"},{k:"notes",l:"Observations",t:"textarea",max:300,wide:true}],
  cols:[["name","Tank"],["site","Site"],["product","Produit"],["capacity","Capacité (L)",0,fmtL],["stock","Stock actuel (L)",0,fmtL],["fillPct","Remplissage"],["level","Niveau",1],["status","Statut",1]]
 },
 fuelreceipts:{
  collection:"fuelReceipts",counter:"fuelReceipts",prefix:"RCV",title:"Réceptions & ajustements",sub:"Livraisons de carburant dans les tanks et corrections de jauge.",noun:"mouvement de tank",filters:{},statusField:"type",statuses:[FUEL_RCV,FUEL_ADJ_P,FUEL_ADJ_M],create:["admin","manager","technician"],edit:["admin","manager"],del:["admin"],
  fields:[{k:"date",l:"Date *",t:"date",def:today,req:true},{k:"tank",l:"Tank *",t:"select",opts:fuelTankNames,req:true},{k:"type",l:"Type de mouvement *",t:"select",opts:()=>currentRole==="technician"?[FUEL_RCV]:[FUEL_RCV,FUEL_ADJ_P,FUEL_ADJ_M],def:FUEL_RCV,req:true},{k:"quantity",l:"Quantité (L) *",t:"number",req:true},{k:"supplier",l:"Fournisseur",t:"text",max:100},{k:"delNote",l:"N° bon de livraison",t:"text",max:60},{k:"unitCost",l:"Prix unitaire (GNF par litre)",t:"number"},{k:"notes",l:"Observations / motif de l'ajustement",t:"textarea",max:300,wide:true}],
  cols:[["date","Date",0,fmtDate],["tank","Tank"],["type","Type",1],["quantity","Quantité (L)",0,fmtL],["supplier","Fournisseur"],["delNote","N° BL"]]
 },
 vehicledocs:{
  collection:"vehicleDocs",photos:true,counter:"vehicleDocs",prefix:"DOC",title:"Documents véhicules",sub:"Assurance, carte grise, visite technique… avec dates d'expiration et alertes.",noun:"document",filters:{machine:true},statusField:"docType",statuses:VD_TYPES,create:["admin","manager"],edit:["admin","manager"],del:["admin"],
  fields:[{k:"machine",l:"Machine / véhicule *",t:"select",opts:parcCodes,req:true},{k:"docType",l:"Type de document *",t:"select",opts:VD_TYPES,def:"Assurance",req:true},{k:"number",l:"N° du document / police",t:"text",max:80},{k:"issuer",l:"Organisme / assureur",t:"text",max:100},{k:"issueDate",l:"Date d'émission",t:"date"},{k:"expiryDate",l:"Date d'expiration",t:"date"},{k:"cost",l:"Coût (GNF)",t:"number"},{k:"notes",l:"Observations",t:"textarea",max:300,wide:true}],
  cols:[["machine","Machine"],["docType","Document"],["number","N°"],["issuer","Organisme"],["expiryDate","Expiration",0,fmtDate],["daysLeft","Délai",0,fmtDays],["validity","Validité",1]]
 },
 tires:{
  collection:"tires",photos:true,counter:"tires",prefix:"PNEU",title:"Pneumatiques",sub:"Cycle de vie, positions, permutations et coûts des pneus.",noun:"pneumatique",filters:{machine:true},statusField:"status",statuses:["En stock","En service","À contrôler","Réformé"],create:["admin","manager"],edit:["admin","manager","technician"],del:["admin"],
  fields:[{k:"serial",l:"N° de série *",t:"text",req:true,max:60},{k:"machine",l:"Machine",t:"select",opts:parcCodes},{k:"position",l:"Position",t:"text",max:30},{k:"brand",l:"Marque",t:"text",max:60},{k:"dimension",l:"Dimension",t:"select",opts:["27.00R49","24.00R35","21.00R35","18.00R25","17.5R25","20.5R25","23.5R25","26.5R25","29.5R25","14.00R24","12.00R24","11.00R20","315/80R22.5","385/65R22.5","295/80R22.5"],custom:"tireDims",blank:true},{k:"mountDate",l:"Date de montage",t:"date"},{k:"meterAtMount",l:"Compteur au montage (h/km)",t:"number"},{k:"status",l:"État *",t:"select",opts:["En stock","En service","À contrôler","Réformé"],def:"En stock"},{k:"pressure",l:"Pression mesurée",t:"number"},{k:"cost",l:"Coût d'achat (GNF)",t:"number"},{k:"notes",l:"Historique / observations",t:"textarea",max:400,wide:true}],
  cols:[["ref","Référence"],["serial","N° série"],["machine","Machine"],["position","Position"],["dimension","Dimension"],["status","État",1]]
 },
 technicians:{
  collection:"technicians",counter:"technicians",prefix:"TECH",title:"Techniciens",sub:"Compétences, habilitations et disponibilité des équipes techniques.",noun:"technicien",statusField:"status",statuses:["Actif","Indisponible","Inactif"],create:["admin","manager"],edit:["admin","manager"],del:["admin"],
  fields:[{k:"name",l:"Nom complet *",t:"text",req:true,max:100},{k:"employeeId",l:"Matricule",t:"text",max:30},{k:"specialty",l:"Spécialité",t:"select",custom:"specialties",opts:["Mécanique engins","Électricité","Hydraulique","Moteur diesel","Pneumatique","Soudure","Instrumentation","Polyvalent"]},{k:"phone",l:"Téléphone",t:"text",max:30},{k:"shift",l:"Équipe / poste",t:"select",custom:"teams",opts:["Jour","Nuit","Rotation A","Rotation B","Rotation C"]},{k:"certifications",l:"Habilitations",t:"textarea",max:300,wide:true},{k:"status",l:"Statut",t:"select",opts:["Actif","Indisponible","Inactif"],def:"Actif"}],
  cols:[["ref","Code"],["name","Nom"],["specialty","Spécialité"],["shift","Équipe"],["phone","Téléphone"],["status","Statut",1]]
 },
 operators:{
  collection:"operators",counter:"operators",prefix:"COND",title:"Opérateurs & conducteurs",sub:"Affectations, catégories d'engins autorisées et suivi des équipes.",noun:"opérateur",filters:{machine:true},statusField:"status",statuses:["Actif","Suspendu","Inactif"],create:["admin","manager"],edit:["admin","manager"],del:["admin"],
  fields:[{k:"name",l:"Nom complet *",t:"text",req:true,max:100},{k:"employeeId",l:"Matricule",t:"text",max:30},{k:"machine",l:"Machine affectée",t:"select",opts:parcCodes},{k:"qualification",l:"Qualification / habilitation",t:"text",max:100},{k:"licenseNumber",l:"N° du permis de conduire",t:"text",max:60},{k:"licenseCategories",l:"Catégories du permis (B, C, EC, engins…)",t:"text",max:60},{k:"licenseExpiry",l:"Permis — date d'expiration",t:"date"},{k:"medicalExpiry",l:"Visite médicale — date d'expiration",t:"date"},{k:"shift",l:"Équipe / poste",t:"select",custom:"teams",opts:["Jour","Nuit","Rotation A","Rotation B","Rotation C"]},{k:"phone",l:"Téléphone",t:"text",max:30},{k:"status",l:"Statut",t:"select",opts:["Actif","Suspendu","Inactif"],def:"Actif"}],
  cols:[["ref","Code"],["name","Nom"],["machine","Machine"],["qualification","Habilitation"],["licenseExpiry","Permis – expiration",0,fmtDate],["licenseValidity","Permis",1],["medicalValidity","Visite médicale",1],["shift","Équipe"],["status","Statut",1]]
 }
};
const crudState={};Object.keys(CRUD).forEach(k=>crudState[k]={items:[],unsub:null,error:"",filter:"",search:"",priority:"",machine:"",type:"",dateFrom:"",dateTo:""});
const crudCan=(k,a)=>CRUD[k][a].includes(currentRole);

function startCruds(){
  stopCruds();
  Object.keys(CRUD).forEach(k=>{
    const st=crudState[k];
    st.unsub=window.ACTI_FIREBASE.db.collection(CRUD[k].collection).orderBy("ref","desc").onSnapshot(snap=>{
      st.items=snap.docs.map(d=>({id:d.id,...d.data()}));st.error="";fuelRecompute();vdRecompute();if(typeof updateNotifBadge==="function")updateNotifBadge();if(currentPage===k||(fuelRelated(k)&&fuelRelated(currentPage))||(k==="workorders"&&currentPage==="maintenance"))render(currentPage);
    },err=>{
      console.error("Firestore "+k+":",err);
      st.error=err.code==="permission-denied"?"Accès refusé par les règles Firestore. Déployez les règles à jour et vérifiez votre rôle.":"Lecture impossible : "+(err.message||err.code);
      if(currentPage===k)render(k);
    });
  });
}
function stopCruds(){Object.keys(CRUD).forEach(k=>{const st=crudState[k];if(st.unsub){st.unsub();st.unsub=null;}st.items=[];st.error="";st.filter="";st.search="";st.priority="";st.machine="";st.type="";st.dateFrom="";st.dateTo="";});}

function crudFiltered(k){
  const c=CRUD[k],st=crudState[k];
  return st.items.filter(i=>{
    const hay=[i.ref,...c.fields.map(f=>i[f.k])].join(" ").toLowerCase();
    const dateValue=String(i.dateDeclaration||i.date||i.dateEcheance||i.expiryDate||i.createdAt?.toDate?.().toISOString?.().slice(0,10)||"").slice(0,10);
    return (!st.filter||i[c.statusField]===st.filter)
      &&(!st.priority||String(i.priorite||i.priority||"")===st.priority)
      &&(!st.machine||String(i.machine||"")===st.machine)
      &&(!st.type||String(i.type||"")===st.type)
      &&(!st.search||hay.includes(st.search.toLowerCase()))
      &&(!st.dateFrom||(dateValue&&dateValue>=st.dateFrom))
      &&(!st.dateTo||(dateValue&&dateValue<=st.dateTo));
  });
}
function renderCrud(k){
  const c=CRUD[k],st=crudState[k],canC=crudCan(k,"create"),canE=crudCan(k,"edit"),canD=crudCan(k,"del");
  const fl=c.filters||{};
  const list=crudFiltered(k);
  const cell=(i,col)=>{const raw=i[col[0]],v=col[3]?col[3](raw):raw;return col[2]?`<td><span class="tag ${TAGS[raw]??""}">${esc(v)}</span></td>`:`<td>${col[0]==="ref"?"<b>"+esc(v)+"</b>":esc(v)}</td>`;};
  const showAct=true,ncols=c.cols.length+(showAct?1:0);
  const rows=list.map(i=>`<tr>${c.cols.map(col=>cell(i,col)).join("")}${showAct?`<td class="row-actions">${i.photos&&i.photos.length?`<button type="button" class="mini" data-ph-open="${k}" data-id="${esc(i.id)}" title="Voir les photos">📷 ${i.photos.length}</button>`:""}<button type="button" class="mini" data-crud-print="${k}" data-id="${esc(i.id)}" title="Imprimer la fiche">Imprimer</button>${canE?`<button type="button" class="mini" data-crud-edit="${k}" data-id="${esc(i.id)}">Modifier</button>`:""}${canD?`<button type="button" class="mini danger" data-crud-del="${k}" data-id="${esc(i.id)}">Supprimer</button>`:""}</td>`:""}</tr>`).join("");
  const body=st.error?`<tr><td class="empty" colspan="${ncols}">${esc(st.error)}</td></tr>`:rows||`<tr><td class="empty" colspan="${ncols}">Aucun enregistrement${st.filter?" pour ce statut":""}.${canC&&!st.filter?" Cliquez sur « + Ajouter ».":""}</td></tr>`;
  const machineOpts=[...new Set(st.items.map(i=>i.machine).filter(Boolean))].sort();
  const priorityOpts=["Basse","Moyenne","Haute","Critique"];
  content.innerHTML=`<div class="panel-head"><div><h2>${c.title}</h2><small>${c.sub} · ${list.length} résultat(s) / ${st.items.length}</small></div></div>
  ${k==="fuel"||k==="fuelreceipts"?fuelTankPanel():k==="vehicledocs"?vdPanel():k==="operators"?opPanel():""}
  <section class="panel advanced-filter-panel af-collapsible${afCls("crud-"+k)}"><div class="advanced-filter-title"><b>⌕ Filtres avancés</b><span class="af-actions">${afBtn("crud-"+k)}<button type="button" class="mini" id="crud-reset">Réinitialiser</button></span></div>
  <div class="advanced-filter-grid">
  <label>Recherche globale<input class="search" id="search" placeholder="Référence, machine, description…" value="${esc(st.search)}"></label>
  <label>Statut<select id="crud-filter"><option value="">Tous les statuts</option>${c.statuses.map(v=>`<option value="${esc(v)}"${v===st.filter?" selected":""}>${esc(v)}</option>`).join("")}</select></label>
  ${fl.priority?`<label>Priorité<select id="crud-priority"><option value="">Toutes les priorités</option>${priorityOpts.map(v=>`<option${v===st.priority?" selected":""}>${v}</option>`).join("")}</select></label>`:""}
  ${fl.type?`<label>Type de maintenance<select id="crud-type"><option value="">Tous les types</option>${MAINT_TYPES.map(v=>`<option${v===st.type?" selected":""}>${v}</option>`).join("")}</select></label>`:""}
  ${fl.machine?`<label>Machine<select id="crud-machine"><option value="">Toutes les machines</option>${machineOpts.map(v=>`<option${v===st.machine?" selected":""}>${esc(v)}</option>`).join("")}</select></label>`:""}
  <label>Du<input type="date" id="crud-from" value="${esc(st.dateFrom)}"></label><label>Au<input type="date" id="crud-to" value="${esc(st.dateTo)}"></label>
  </div></section>
  <div class="toolbar">${canC?`<button class="action" type="button" data-crud-add="${k}">+ Ajouter</button>`:""}<button class="action" type="button" data-crud-export="${k}">Exporter (CSV)</button><button class="action" type="button" data-crud-print-list="${k}">Imprimer la liste</button></div>
  <div class="table-wrap"><table id="table"><thead><tr>${c.cols.map(x=>`<th>${x[1]}</th>`).join("")}<th class="no-print">Actions</th></tr></thead><tbody>${body}</tbody></table></div>`;
  const bind=(id,key)=>document.getElementById(id)?.addEventListener("change",e=>{st[key]=e.target.value;render(k);});
  document.getElementById("search").addEventListener("input",e=>{st.search=e.target.value;render(k);const el=document.getElementById("search");el.focus();el.setSelectionRange(el.value.length,el.value.length);});
  bind("crud-filter","filter");bind("crud-priority","priority");bind("crud-machine","machine");bind("crud-type","type");bind("crud-from","dateFrom");bind("crud-to","dateTo");
  document.getElementById("crud-reset").addEventListener("click",()=>{Object.assign(st,{filter:"",search:"",priority:"",machine:"",type:"",dateFrom:"",dateTo:""});render(k);});
}

// Export CSV : reprend exactement les lignes filtrées affichées à l'écran.
function exportCrud(k){
  const c=CRUD[k],items=crudFiltered(k);
  if(!items.length){notify("Rien à exporter avec les filtres actuels.");return;}
  const cols=[["ref","Référence"]].concat(c.fields.map(f=>[f.k,f.l.replace(" *","")]));
  const q=v=>csvQ(v);
  const csv="\ufeff"+[cols.map(x=>q(x[1])).join(";")].concat(items.map(i=>cols.map(x=>q(i[x[0]])).join(";"))).join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download=k+"-"+today()+".csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

// V2.3.1 : numéro + document créés dans UNE transaction. Si la validation échoue, le compteur n'est pas consommé (plus de trous).
async function createNumbered(k,fields){
  const c=CRUD[k],db=window.ACTI_FIREBASE.db,cref=db.collection("counters").doc(c.counter);
  const year=new Date().getFullYear();
  return db.runTransaction(async tx=>{
    const s=await tx.get(cref);const n=(s.exists?(s.data().n||0):0)+1;
    const ref=`${c.prefix}-${year}-${String(n).padStart(4,"0")}`;
    tx.set(cref,{n});
    tx.set(db.collection(c.collection).doc(ref),{...fields,ref});
    return ref;
  });
}

function openCrudForm(k,id){
  const c=CRUD[k],it=id?crudState[k].items.find(x=>x.id===id):null;
  if(id&&!it)return;
  const techOnly=!!it&&currentRole==="technician"&&!!c.techFields;
  const val=f=>it?it[f.k]??"":(typeof f.def==="function"?f.def():f.def??"");
  const field=f=>{
    const dis=techOnly&&!c.techFields.includes(f.k)?" disabled":"";
    const v=val(f);
    let inner;
    if(f.t==="select"){let o=typeof f.opts==="function"?f.opts():f.opts;if(v&&!o.includes(v))o=[v].concat(o);
      inner=`<select name="${f.k}"${f.custom?` data-qc-list="${f.custom}"`:""}${dis}>${f.req&&!v?'<option value="">— choisir —</option>':(f.blank?'<option value="">— non renseignée —</option>':"")}${o.map(x=>`<option${x===v?" selected":""}>${esc(x)}</option>`).join("")}</select>`;}
    else if(f.t==="textarea")inner=`<textarea name="${f.k}" rows="2" maxlength="${f.max||500}"${dis}>${esc(v)}</textarea>`;
    else inner=`<input name="${f.k}" type="${f.t}" value="${esc(v)}"${f.t==="number"?' min="0" step="0.1"':''}${f.max?` maxlength="${f.max}"`:""}${dis}>`;
    return `<label class="${f.wide?"wide":""}">${f.l}${inner}</label>`;
  };
  const m=document.createElement("div");m.className="modal-back";m.id="eq-modal";
  m.innerHTML=`<form class="modal" novalidate><h3>${it?"Modifier – "+esc(it.ref):"Nouveau : "+c.noun}</h3><div class="form-grid">${c.fields.map(field).join("")}${c.photos?phBlock("Photos (4 max)"):""}</div><p class="form-error" id="eq-error" role="alert"></p><div class="modal-actions"><button type="button" class="action ghost" data-eq-cancel>Annuler</button><button type="submit" class="action">Enregistrer</button></div></form>`;
  document.body.appendChild(m);
  const form=m.querySelector("form"),err=m.querySelector("#eq-error");
  const ph=c.photos?phBind(form,it&&it.photos,4):null;
  m.addEventListener("click",ev=>{if(ev.target===m||ev.target.closest("[data-eq-cancel]"))m.remove();});
  form.addEventListener("submit",async ev=>{
    ev.preventDefault();
    if(ph&&ph.busy()){err.textContent="Une photo est en cours de traitement, patientez un instant.";return;}
    const d={};
    for(const f of c.fields){
      if(techOnly&&!c.techFields.includes(f.k))continue;
      const raw=form.elements[f.k];d[f.k]=f.t==="number"?(raw.value===""?null:Number(raw.value)):(raw.value||"").trim();
      if(f.req&&!d[f.k]){err.textContent="Champ obligatoire : "+f.l.replace(" *","")+".";return;}
    }
    d.updatedAt=firebase.firestore.FieldValue.serverTimestamp();
    d.updatedBy=(window.ACTI_FIREBASE.auth.currentUser||{}).email||"";
    const btn=form.querySelector('[type="submit"]');btn.disabled=true;err.textContent="";
    try{
      const db=window.ACTI_FIREBASE.db;
      if(ph)d.photos=await phSave(ph,c.collection);
      if(it){await db.collection(c.collection).doc(it.id).update(d);await appendAudit("MODIFICATION",c.title,it.ref,phAudit(it),phAudit(d),`Modification de ${c.noun}`);}
      else{let ref;if(["breakdowns","workorders"].includes(k)){ref=await createNumbered(k,{...d,createdAt:d.updatedAt,createdBy:d.updatedBy});d.ref=ref;}else{const docRef=db.collection(c.collection).doc();ref=docRef.id;d.ref=ref;await docRef.set({...d,createdAt:d.updatedAt,createdBy:d.updatedBy});}await appendAudit("CRÉATION",c.title,ref,null,phAudit(d),`Création de ${c.noun}`);}
      m.remove();notify(it?"Modification enregistrée.":"Enregistré.");
    }catch(ex){console.error(ex);err.textContent=ex.code==="permission-denied"?"Action refusée : droits insuffisants.":"Enregistrement impossible : "+(ex.message||ex.code);btn.disabled=false;}
  });
  const first=form.querySelector("input:not([disabled]),select:not([disabled]),textarea:not([disabled])");if(first)first.focus();
}

async function deleteCrud(k,id){
  const it=crudState[k].items.find(x=>x.id===id);if(!it)return;
  if(!confirm("Supprimer définitivement "+it.ref+" ?"))return;
  try{await window.ACTI_FIREBASE.db.collection(CRUD[k].collection).doc(id).delete();await phDeleteAll(it.photos);await appendAudit("SUPPRESSION",CRUD[k].title,it.ref,phAudit(it),null,`Suppression de ${CRUD[k].noun}`);notify("Supprimé.");}
  catch(ex){console.error(ex);notify(ex.code==="permission-denied"?"Suppression refusée : droits insuffisants.":"Suppression impossible.");}
}

document.addEventListener("click",ev=>{
  let b;
  if(b=ev.target.closest("[data-crud-add]")){if(crudCan(b.dataset.crudAdd,"create"))openCrudForm(b.dataset.crudAdd);}
  else if(b=ev.target.closest("[data-crud-edit]")){if(crudCan(b.dataset.crudEdit,"edit"))openCrudForm(b.dataset.crudEdit,b.dataset.id);}
  else if(b=ev.target.closest("[data-crud-del]")){if(crudCan(b.dataset.crudDel,"del"))deleteCrud(b.dataset.crudDel,b.dataset.id);}
  else if(b=ev.target.closest("[data-crud-export]"))exportCrud(b.dataset.crudExport);
  else if(b=ev.target.closest("[data-crud-print-list]"))printCrudList(b.dataset.crudPrintList);
  else if(b=ev.target.closest("[data-crud-print]"))printCrudSheet(b.dataset.crudPrint,b.dataset.id);
});


// V2.3.4 : impression. « Imprimer » (par ligne) produit une fiche A4 ; « Imprimer la liste » imprime le tableau filtré.
function crudPrint(cls,prepare){
  document.body.classList.add(cls);
  const done=()=>{document.body.classList.remove(cls);document.getElementById("print-sheet")?.remove();window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done);
  const go=()=>{try{window.print();}catch(e){done();}};
  prepare?prepare().then(go,go):go();
}
function printCrudList(k){
  if(!crudFiltered(k).length){notify("Rien à imprimer avec les filtres actuels.");return;}
  crudPrint("printing-list");
}
function printCrudSheet(k,id){
  const c=CRUD[k],it=crudState[k].items.find(x=>x.id===id);if(!it)return;
  const val=(f)=>{const v=it[f.k];if(v===undefined||v===null||v==="")return"—";return f.t==="date"?fmtDate(v):String(v);};
  const rows=c.fields.map(f=>`<tr class="${f.wide?"wide":""}"><th>${esc(f.l.replace(" *",""))}</th><td>${esc(val(f)).replace(/\n/g,"<br>")}</td></tr>`).join("");
  const created=it.createdAt?.toDate?it.createdAt.toDate().toLocaleString("fr-FR"):"";
  const sheet=document.createElement("div");sheet.id="print-sheet";
  sheet.innerHTML=`<header><img src="logo-acti-forage.png" alt=""><div><b>ACTI-FORAGE SARL</b><span>GMAO PRO · Siguiri, Guinée</span></div></header>
  <h1>${esc(c.title)} — ${esc(it.ref||"")}</h1>
  <table class="sheet-table"><tbody>${rows}</tbody></table>
  <p class="sheet-meta">${it.createdBy?"Créé par "+esc(it.createdBy):""}${created?" le "+esc(created):""} · Imprimé le ${esc(new Date().toLocaleString("fr-FR"))}</p>
  <div class="sheet-sign"><div>Établi par<br><br><br></div><div>Technicien / Exécutant<br><br><br></div><div>Responsable / Validation<br><br><br></div></div>`;
  if(k==="workorders"||k==="breakdowns"){
    const wo=k==="workorders",g=n=>esc(val(c.fields.find(f=>f.k===n)||{k:n}));
    const box=(l,v,x="")=>`<div class="bx ${x}"><span class="k">${l}</span><br>${v}</div>`;
    const info=wo?[["Type",g("type")],["Responsable",g("responsable")],["Échéance",g("dateEcheance")],["Statut",g("statut")]]
      :[["Date de déclaration",g("dateDeclaration")],["Statut",g("statut")],["Compteur à la panne (h)",g("meterAtFailure")],["Immobilisation (h)",g("downtimeHours")]];
    const lines=n=>Array.from({length:n},()=>`<div class="line"><span class="cb"></span></div>`).join("");
    sheet.innerHTML=`<header><img src="logo-acti-forage.png" alt=""><div><b>ACTI-FORAGE SARL</b><span>GMAO PRO · Siguiri, Guinée</span></div></header>
    <div class="bon-title"><b>${wo?"BON DE TRAVAIL":"BON D'INTERVENTION"} · ${esc(it.ref||"")}</b><span>${esc(it.machine||"")} · Priorité ${g("priorite")}</span></div>
    ${box(wo?"Travail à réaliser":"Incident",esc(wo?it.travail||"—":it.incident||"—"))}
    <div class="bon-grid">${info.map(x=>box(x[0],x[1])).join("")}</div>
    ${wo?"":box("Diagnostic / cause",g("diagnostic").replace(/\n/g,"<br>"),"tall")}
    ${box("Notes",g("notes").replace(/\n/g,"<br>"),"tall")}
    <div class="bx"><span class="k">Tâches réalisées</span>${lines(5)}</div>
    <table class="parts"><thead><tr><th>Pièce utilisée</th><th style="width:16%">Qté</th><th style="width:26%">Réf. stock</th></tr></thead><tbody>${"<tr><td></td><td></td><td></td></tr>".repeat(4)}</tbody></table>
    <div class="bon-grid three"><div class="bx">Début : ____ h ____</div><div class="bx">Fin : ____ h ____</div><div class="bx">Durée : ______ h</div></div>
    <p class="sheet-meta">${it.createdBy?"Créé par "+esc(it.createdBy):""}${created?" le "+esc(created):""} · Imprimé le ${esc(new Date().toLocaleString("fr-FR"))}</p>
    <div class="sheet-sign two"><div>Technicien / Exécutant<br><br><br></div><div>Responsable / Validation<br><br><br></div></div>`;
  }
  document.body.appendChild(sheet);
  const img=sheet.querySelector("img");
  crudPrint("printing-sheet",()=>img&&img.decode?img.decode().catch(()=>{}):Promise.resolve());
}

// V2.3.5 : bouton « Imprimer la page » ajouté automatiquement aux pages sans impression propre
// (plans préventifs, pièces et coûts, opérations, cycles camions, pilotage, journal d'audit, parc…).
(function(){
  const host=document.getElementById("content");if(!host)return;
  const addBtn=()=>{
    if(host.querySelector("[data-crud-print-list],#reports-print,[data-print-page]"))return;
    const head=host.querySelector(".panel-head");if(!head)return;
    const b=document.createElement("button");b.type="button";b.className="action ghost";b.dataset.printPage="1";b.textContent="Imprimer la page";
    head.appendChild(b);
  };
  new MutationObserver(addBtn).observe(host,{childList:true});
  document.addEventListener("click",ev=>{if(ev.target.closest("[data-print-page]"))crudPrint("printing-page");});
})();
