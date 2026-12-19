// ACTI-FORAGE GMAO PRO V1.8.0 — suivi des opérations minières.
// Les indicateurs sont calculés uniquement à partir des relevés saisis dans Firestore.
const opsState={events:[],logs:[],unsubs:[],error:"",filter:"30"};
const opsDb=()=>window.ACTI_FIREBASE?.db;
const opsToday=()=>new Date().toISOString().slice(0,10);
const opsNum=n=>Number(n||0);
const opsFmt=n=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1}).format(n||0);
const opsCanWrite=()=>["admin","manager","technician"].includes(currentRole);
function startOperations(){
 stopOperations();const db=opsDb();if(!db)return;
 opsState.unsubs.push(db.collection("equipmentEvents").orderBy("createdAt","desc").limit(500).onSnapshot(s=>{
  opsState.events=s.docs.map(d=>({id:d.id,...d.data()}));opsState.error="";if(currentPage==="operations")renderOperations();
 },e=>{console.error("equipmentEvents",e);opsState.error=e.code==="permission-denied"?"Accès refusé pour les événements d'exploitation. Déployez les règles V1.8.0.":e.message||"Lecture des événements impossible.";if(currentPage==="operations")renderOperations();}));
 opsState.unsubs.push(db.collection("productionLogs").orderBy("createdAt","desc").limit(500).onSnapshot(s=>{
  opsState.logs=s.docs.map(d=>({id:d.id,...d.data()}));if(currentPage==="operations")renderOperations();
 },e=>{console.error("productionLogs",e);opsState.error=e.code==="permission-denied"?"Accès refusé pour les relevés de production. Déployez les règles V1.8.0.":e.message||"Lecture des relevés impossible.";if(currentPage==="operations")renderOperations();}));
}
function stopOperations(){opsState.unsubs.forEach(u=>u&&u());opsState.unsubs=[];opsState.events=[];opsState.logs=[];opsState.error="";opsState.filter="30";}
function opsInRange(date,days){if(!date)return false;const d=new Date(date+"T00:00:00");const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-days+1);return d>=from&&d<=new Date(new Date().setHours(23,59,59,999));}
function opsData(){
 const days=Number(opsState.filter)||30;
 const logs=opsState.logs.filter(x=>opsInRange(x.logDate,days));
 const events=opsState.events.filter(x=>opsInRange(x.eventDate,days));
 const operating=logs.reduce((a,x)=>a+opsNum(x.operatingHours),0);
 const scheduled=logs.reduce((a,x)=>a+opsNum(x.scheduledHours),0);
 const produced=logs.reduce((a,x)=>a+opsNum(x.productionQuantity),0);
 const planned=events.filter(x=>x.kind==="ARRÊT PLANIFIÉ").reduce((a,x)=>a+opsNum(x.durationHours),0);
 const unplanned=events.filter(x=>x.kind==="ARRÊT NON PLANIFIÉ").reduce((a,x)=>a+opsNum(x.durationHours),0);
 const availabilityBase=scheduled>0?Math.max(0,Math.min(100,(scheduled-unplanned)/scheduled*100)):null;
 const utilizationBase=scheduled>0?Math.max(0,Math.min(100,operating/scheduled*100)):null;
 const byMachine={};
 logs.forEach(x=>{const k=x.machine||"Non renseigné";byMachine[k]??={machine:k,hours:0,scheduled:0,production:0,unit:x.unit||""};byMachine[k].hours+=opsNum(x.operatingHours);byMachine[k].scheduled+=opsNum(x.scheduledHours);byMachine[k].production+=opsNum(x.productionQuantity);});
 return {days,logs,events,operating,scheduled,produced,planned,unplanned,availabilityBase,utilizationBase,byMachine:Object.values(byMachine).sort((a,b)=>b.hours-a.hours)};
}
function opsEquipmentOptions(){return (parc||[]).map(e=>`<option value="${esc(e.code)}">${esc(e.code)} · ${esc(e.designation)}</option>`).join("");}
function opsRenderRows(d){
 const events=d.events.slice(0,80).map(x=>`<tr><td>${esc(x.eventDate||"—")}</td><td>${esc(x.machine)}</td><td>${esc(x.kind)}</td><td>${opsFmt(x.durationHours)} h</td><td>${esc(x.reason||"—")}</td><td>${esc(x.createdBy||"—")}</td></tr>`).join("")||'<tr><td colspan="6" class="empty">Aucun arrêt enregistré sur la période.</td></tr>';
 const logs=d.logs.slice(0,80).map(x=>`<tr><td>${esc(x.logDate||"—")}</td><td>${esc(x.shift||"—")}</td><td>${esc(x.machine||"—")}</td><td>${opsFmt(x.operatingHours)} h</td><td>${opsFmt(x.scheduledHours)} h</td><td>${opsFmt(x.productionQuantity)} ${esc(x.unit||"")}</td><td>${esc(x.createdBy||"—")}</td></tr>`).join("")||'<tr><td colspan="7" class="empty">Aucun relevé de production sur la période.</td></tr>';
 const machines=d.byMachine.map(x=>`<tr><td><b>${esc(x.machine)}</b></td><td>${opsFmt(x.hours)} h</td><td>${opsFmt(x.scheduled)} h</td><td>${opsFmt(x.scheduled?x.hours/x.scheduled*100:0)} %</td><td>${opsFmt(x.production)} ${esc(x.unit)}</td></tr>`).join("")||'<tr><td colspan="5" class="empty">Les performances apparaîtront après les premiers relevés.</td></tr>';
 return {events,logs,machines};
}
function renderOperations(){
 const d=opsData(),rows=opsRenderRows(d),can=opsCanWrite(),equip=opsEquipmentOptions();
 const availability=d.availabilityBase===null?"—":opsFmt(d.availabilityBase)+" %";
 const utilization=d.utilizationBase===null?"—":opsFmt(d.utilizationBase)+" %";
 content.innerHTML=`<div class="panel-head"><div><h2>Opérations minières & disponibilité</h2><small>Suivi des heures de marche, arrêts planifiés/non planifiés et production par engin. Les chiffres reposent exclusivement sur les relevés saisis.</small></div><select id="ops-range" class="mini"><option value="7"${d.days===7?" selected":""}>7 derniers jours</option><option value="30"${d.days===30?" selected":""}>30 derniers jours</option><option value="90"${d.days===90?" selected":""}>90 derniers jours</option></select></div>
 ${opsState.error?`<div class="notice warn">${esc(opsState.error)}</div>`:""}
 <div class="kpis report-kpis"><div class="kpi navy"><label>Heures de marche</label><strong>${opsFmt(d.operating)}</strong><small>heures déclarées</small></div><div class="kpi green"><label>Disponibilité calculée</label><strong>${availability}</strong><small>base heures planifiées − arrêts non planifiés</small></div><div class="kpi blue"><label>Taux d'utilisation</label><strong>${utilization}</strong><small>marche / heures planifiées</small></div><div class="kpi orange"><label>Arrêts planifiés</label><strong>${opsFmt(d.planned)} h</strong><small>événements déclarés</small></div><div class="kpi red"><label>Arrêts non planifiés</label><strong>${opsFmt(d.unplanned)} h</strong><small>événements déclarés</small></div><div class="kpi navy"><label>Production enregistrée</label><strong>${opsFmt(d.produced)}</strong><small>unités selon les relevés</small></div></div>
 <div class="report-grid"><section class="panel"><h3>Enregistrer un relevé de production</h3>${can?`<form id="ops-production-form" class="shift-form">
 <label>Date *<input name="logDate" type="date" value="${opsToday()}" required></label><label>Poste *<select name="shift"><option>Jour</option><option>Nuit</option></select></label>
 <label>Équipement *<select name="machine" required><option value="">Sélectionner un engin</option>${equip}</select></label><label>Heures de marche *<input name="operatingHours" type="number" min="0" max="24" step=".1" required></label>
 <label>Heures planifiées *<input name="scheduledHours" type="number" min="0" max="24" step=".1" required></label><label>Production / activité *<input name="productionQuantity" type="number" min="0" step=".01" value="0" required></label>
 <label>Unité *<select name="unit"><option value="tonnes">tonnes</option><option value="voyages">voyages</option><option value="mètres forés">mètres forés</option><option value="heures groupe">heures groupe</option><option value="unités">unités</option></select></label>
 <label class="wide">Commentaire<textarea name="notes" rows="2" maxlength="1000" placeholder="Production, conditions, limitations…"></textarea></label><div class="wide"><button class="action" type="submit">Enregistrer le relevé</button></div></form>`:'<p class="empty">Accès en lecture seule.</p>'}</section>
 <section class="panel"><h3>Déclarer un arrêt / événement</h3>${can?`<form id="ops-event-form" class="shift-form">
 <label>Date *<input name="eventDate" type="date" value="${opsToday()}" required></label><label>Équipement *<select name="machine" required><option value="">Sélectionner un engin</option>${equip}</select></label>
 <label>Type d'événement *<select name="kind"><option>ARRÊT PLANIFIÉ</option><option>ARRÊT NON PLANIFIÉ</option><option>REMISE EN SERVICE</option></select></label><label>Durée (heures) *<input name="durationHours" type="number" min="0" max="744" step=".1" value="0" required></label>
 <label class="wide">Cause / description *<textarea name="reason" rows="3" maxlength="1200" required placeholder="Cause, diagnostic, action, référence OT…"></textarea></label><div class="wide"><button class="action" type="submit">Enregistrer l'événement</button></div></form>`:'<p class="empty">Accès en lecture seule.</p>'}</section></div>
 <section class="panel"><h3>Performance par équipement</h3><div class="table-wrap"><table><thead><tr><th>Équipement</th><th>Marche</th><th>Planifié</th><th>Utilisation</th><th>Production</th></tr></thead><tbody>${rows.machines}</tbody></table></div></section>
 <section class="panel"><h3>Historique des événements d'arrêt</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Équipement</th><th>Type</th><th>Durée</th><th>Cause / description</th><th>Déclaré par</th></tr></thead><tbody>${rows.events}</tbody></table></div></section>
 <section class="panel"><h3>Historique des relevés de production</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Poste</th><th>Équipement</th><th>Marche</th><th>Planifié</th><th>Production</th><th>Déclaré par</th></tr></thead><tbody>${rows.logs}</tbody></table></div></section>
 <div class="report-actions"><button class="action" id="ops-export" type="button">Exporter les données CSV</button><button class="action" id="ops-print" type="button">Imprimer / PDF</button></div>
 <p class="audit-note">Méthode : disponibilité estimée = (heures planifiées − arrêts non planifiés) / heures planifiées. Utilisation = heures de marche / heures planifiées. Ces indicateurs sont provisoires et ne remplacent pas les KPI officiels du site sans validation des règles de calcul. Les événements sont historisés sans modification/suppression depuis l'application.</p>`;
 document.getElementById("ops-range").addEventListener("change",e=>{opsState.filter=e.target.value;renderOperations();});
 document.getElementById("ops-production-form")?.addEventListener("submit",saveProductionLog);
 document.getElementById("ops-event-form")?.addEventListener("submit",saveEquipmentEvent);
 document.getElementById("ops-export").addEventListener("click",()=>exportOperationsCsv(d));
 document.getElementById("ops-print").addEventListener("click",()=>window.print());
}
async function saveProductionLog(e){
 e.preventDefault();const form=e.currentTarget,fd=new FormData(form),hours=Number(fd.get("operatingHours")),scheduled=Number(fd.get("scheduledHours")),qty=Number(fd.get("productionQuantity"));
 if(hours>scheduled){notify("Les heures de marche ne peuvent pas dépasser les heures planifiées.");return;}
 const user=window.ACTI_FIREBASE?.auth?.currentUser;if(!user){notify("Session Firebase absente.");return;}
 const data={logDate:String(fd.get("logDate")),shift:String(fd.get("shift")),machine:String(fd.get("machine")),operatingHours:hours,scheduledHours:scheduled,productionQuantity:qty,unit:String(fd.get("unit")),notes:String(fd.get("notes")||""),createdBy:user.email||"",createdByUid:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp(),clientAt:new Date().toISOString()};
 try{await opsDb().collection("productionLogs").add(data);await appendAudit("CRÉATION","Relevé de production",data.machine,null,{...data,createdAt:undefined},"Saisie opérationnelle "+data.logDate+" · "+data.shift);notify("Relevé de production enregistré.");form.reset();renderOperations();}
 catch(err){console.error(err);notify("Enregistrement impossible : "+(err.code||err.message));}
}
async function saveEquipmentEvent(e){
 e.preventDefault();const form=e.currentTarget,fd=new FormData(form),duration=Number(fd.get("durationHours"));
 const user=window.ACTI_FIREBASE?.auth?.currentUser;if(!user){notify("Session Firebase absente.");return;}
 const data={eventDate:String(fd.get("eventDate")),machine:String(fd.get("machine")),kind:String(fd.get("kind")),durationHours:duration,reason:String(fd.get("reason")),createdBy:user.email||"",createdByUid:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp(),clientAt:new Date().toISOString()};
 try{await opsDb().collection("equipmentEvents").add(data);await appendAudit("CRÉATION","Événement d'exploitation",data.machine,null,{...data,createdAt:undefined},"Événement "+data.kind+" · "+data.eventDate);notify("Événement d'exploitation enregistré.");form.reset();renderOperations();}
 catch(err){console.error(err);notify("Enregistrement impossible : "+(err.code||err.message));}
}
function exportOperationsCsv(d){
 const rows=[["Date","Type","Poste","Machine","Heures marche","Heures planifiées","Production","Unité","Durée arrêt","Cause","Déclaré par"]];
 d.logs.forEach(x=>rows.push([x.logDate,"PRODUCTION",x.shift,x.machine,x.operatingHours,x.scheduledHours,x.productionQuantity,x.unit,"",x.notes,x.createdBy]));
 d.events.forEach(x=>rows.push([x.eventDate,x.kind,"",x.machine,"","","","",x.durationHours,x.reason,x.createdBy]));
 const csv="\ufeff"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(";")).join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="ACTI-FORAGE_operations_"+opsToday()+".csv";a.click();URL.revokeObjectURL(a.href);
}
