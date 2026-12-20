// ACTI-FORAGE GMAO PRO V1.8.0 — suivi des opérations minières.
// Les indicateurs sont calculés uniquement à partir des relevés saisis dans Firestore.
const OPS_MAX=5000;
function opsRefresh(){if(currentPage==="operations")renderOperations();else if(currentPage==="pilotage")renderPilotage();}
const opsState={events:[],logs:[],unsubs:[],error:"",filter:"30"};
const opsDb=()=>window.ACTI_FIREBASE?.db;
const opsToday=()=>localISODate();
const opsNum=n=>Number(n||0);
const opsFmt=n=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1}).format(n||0);
const opsCanWrite=()=>["admin","manager","technician"].includes(currentRole);
function startOperations(){
 stopOperations();const db=opsDb();if(!db)return;
 opsState.unsubs.push(db.collection("equipmentEvents").where("eventDate",">=",sinceISO(95)).orderBy("eventDate","desc").limit(OPS_MAX).onSnapshot(s=>{
  opsState.events=s.docs.map(d=>({id:d.id,...d.data()}));opsState.truncE=s.size>=OPS_MAX;opsState.error="";opsRefresh();
 },e=>{console.error("equipmentEvents",e);opsState.error=e.code==="permission-denied"?"Accès refusé pour les événements d'exploitation. Déployez les règles V1.8.0.":e.message||"Lecture des événements impossible.";if(currentPage==="operations")renderOperations();}));
 opsState.unsubs.push(db.collection("productionLogs").where("logDate",">=",sinceISO(95)).orderBy("logDate","desc").limit(OPS_MAX).onSnapshot(s=>{
  opsState.logs=s.docs.map(d=>({id:d.id,...d.data()}));opsState.truncL=s.size>=OPS_MAX;opsRefresh();
 },e=>{console.error("productionLogs",e);opsState.error=e.code==="permission-denied"?"Accès refusé pour les relevés de production. Déployez les règles V1.8.0.":e.message||"Lecture des relevés impossible.";if(currentPage==="operations")renderOperations();}));
}
function stopOperations(){opsState.unsubs.forEach(u=>u&&u());opsState.unsubs=[];opsState.events=[];opsState.logs=[];opsState.error="";opsState.filter="30";}
function opsInRange(date,days){if(!date)return false;const d=new Date(date+"T00:00:00");const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-days+1);return d>=from&&d<=new Date(new Date().setHours(23,59,59,999));}
function opsData(){
 const days=Number(opsState.filter)||30;
 const logsAll=opsState.logs.filter(x=>opsInRange(x.logDate,days));
 const eventsAll=opsState.events.filter(x=>opsInRange(x.eventDate,days));
 const logs=logsAll.filter(x=>!x.voided),events=eventsAll.filter(x=>!x.voided);
 const operating=logs.reduce((a,x)=>a+opsNum(x.operatingHours),0);
 const scheduled=logs.reduce((a,x)=>a+opsNum(x.scheduledHours),0);
 const produced={};logs.forEach(x=>{const u=x.unit||"unités";produced[u]=(produced[u]||0)+opsNum(x.productionQuantity);});
 const planned=events.filter(x=>x.kind==="ARRÊT PLANIFIÉ").reduce((a,x)=>a+opsNum(x.durationHours),0);
 const unplanned=events.filter(x=>x.kind==="ARRÊT NON PLANIFIÉ").reduce((a,x)=>a+opsNum(x.durationHours),0);
 const byMachine={};
 logs.forEach(x=>{const k=x.machine||"Non renseigné";if(!byMachine[k])byMachine[k]={machine:k,hours:0,scheduled:0,production:0,unit:x.unit||""};byMachine[k].hours+=opsNum(x.operatingHours);byMachine[k].scheduled+=opsNum(x.scheduledHours);byMachine[k].production+=opsNum(x.productionQuantity);});
 // Disponibilité : seuls les arrêts non planifiés des engins qui ont des heures planifiées sur la période sont retenus.
 const logged=new Set(Object.keys(byMachine));
 const unplannedLogged=events.filter(x=>x.kind==="ARRÊT NON PLANIFIÉ"&&logged.has(x.machine)).reduce((a,x)=>a+opsNum(x.durationHours),0);
 const availabilityBase=scheduled>0?Math.max(0,Math.min(100,(scheduled-unplannedLogged)/scheduled*100)):null;
 const utilizationBase=scheduled>0?Math.max(0,Math.min(100,operating/scheduled*100)):null;
 return {days,logs,events,logsAll,eventsAll,operating,scheduled,produced,planned,unplanned,unplannedLogged,availabilityBase,utilizationBase,byMachine:Object.values(byMachine).sort((a,b)=>b.hours-a.hours)};
}
function opsEquipmentOptions(){return (parc||[]).map(e=>`<option value="${esc(e.code)}">${esc(e.code)} · ${esc(e.designation)}</option>`).join("");}
function opsRenderRows(d){
 const events=d.eventsAll.slice(0,80).map(x=>`<tr${voidStyle(x)}><td>${esc(x.eventDate||"—")}</td><td>${esc(x.machine)}</td><td>${esc(x.kind)}</td><td>${opsFmt(x.durationHours)} h</td><td>${esc(x.reason||"—")}${voidInfo(x)}</td><td>${esc(x.createdBy||"—")}</td><td>${voidBtn("equipmentEvents",x,(x.machine||"")+" · "+(x.kind||"")+" · "+(x.eventDate||""))}</td></tr>`).join("")||'<tr><td colspan="7" class="empty">Aucun arrêt enregistré sur la période.</td></tr>';
 const logs=d.logsAll.slice(0,80).map(x=>`<tr${voidStyle(x)}><td>${esc(x.logDate||"—")}</td><td>${esc(x.shift||"—")}</td><td>${esc(x.machine||"—")}</td><td>${opsFmt(x.operatingHours)} h</td><td>${opsFmt(x.scheduledHours)} h</td><td>${opsFmt(x.productionQuantity)} ${esc(x.unit||"")}</td><td>${esc(x.createdBy||"—")}${voidInfo(x)}</td><td>${voidBtn("productionLogs",x,(x.machine||"")+" · "+(x.logDate||"")+" · "+(x.shift||""))}</td></tr>`).join("")||'<tr><td colspan="8" class="empty">Aucun relevé de production sur la période.</td></tr>';
 const machines=d.byMachine.map(x=>`<tr><td><b>${esc(x.machine)}</b></td><td>${opsFmt(x.hours)} h</td><td>${opsFmt(x.scheduled)} h</td><td>${opsFmt(x.scheduled?x.hours/x.scheduled*100:0)} %</td><td>${opsFmt(x.production)} ${esc(x.unit)}</td></tr>`).join("")||'<tr><td colspan="5" class="empty">Les performances apparaîtront après les premiers relevés.</td></tr>';
 return {events,logs,machines};
}
function renderOperations(){
 const d=opsData(),rows=opsRenderRows(d),can=opsCanWrite(),equip=opsEquipmentOptions();
 const availability=d.availabilityBase===null?"—":opsFmt(d.availabilityBase)+" %";
 const utilization=d.utilizationBase===null?"—":opsFmt(d.utilizationBase)+" %";
 content.innerHTML=`<div class="panel-head"><div><h2>Opérations minières & disponibilité</h2><small>Suivi des heures de marche, arrêts planifiés/non planifiés et production par engin. Les chiffres reposent exclusivement sur les relevés saisis.</small></div><select id="ops-range" class="mini"><option value="7"${d.days===7?" selected":""}>7 derniers jours</option><option value="30"${d.days===30?" selected":""}>30 derniers jours</option><option value="90"${d.days===90?" selected":""}>90 derniers jours</option></select></div>
 ${opsState.error?`<div class="notice warn">${esc(opsState.error)}</div>`:""}
 ${(opsState.truncE||opsState.truncL)?`<div class="notice warn">Limite de ${OPS_MAX} enregistrements atteinte : les indicateurs peuvent être incomplets. Réduisez la période.</div>`:""}
 <div class="kpis report-kpis"><div class="kpi navy"><label>Heures de marche</label><strong>${opsFmt(d.operating)}</strong><small>heures déclarées</small></div><div class="kpi green"><label>Disponibilité calculée</label><strong>${availability}</strong><small>(planifié − arrêts non planifiés des engins relevés) / planifié</small></div><div class="kpi blue"><label>Taux d'utilisation</label><strong>${utilization}</strong><small>marche / heures planifiées</small></div><div class="kpi orange"><label>Arrêts planifiés</label><strong>${opsFmt(d.planned)} h</strong><small>événements déclarés</small></div><div class="kpi red"><label>Arrêts non planifiés</label><strong>${opsFmt(d.unplanned)} h</strong><small>événements déclarés</small></div><div class="kpi navy"><label>Production enregistrée</label><strong style="font-size:${Object.keys(d.produced).length>1?"15px":"inherit"}">${Object.keys(d.produced).length?Object.entries(d.produced).map(([u,v])=>opsFmt(v)+" "+esc(u)).join(" · "):"—"}</strong><small>par unité — jamais additionnées entre elles</small></div></div>
 <div class="report-grid"><section class="panel"><h3>Enregistrer un relevé de production</h3>${can?`<form id="ops-production-form" class="shift-form">
 <label>Date *<input name="logDate" type="date" value="${opsToday()}" required></label><label>Poste *<select name="shift"><option>Jour</option><option>Nuit</option></select></label>
 <label>Équipement *<select name="machine" required><option value="">Sélectionner un engin</option>${equip}</select></label><label>Heures de marche *<input name="operatingHours" type="number" min="0" max="24" step=".1" required></label>
 <label>Heures planifiées *<input name="scheduledHours" type="number" min="0" max="24" step=".1" required></label><label>Production / activité *<input name="productionQuantity" type="number" min="0" step=".01" value="0" required></label>
 <label>Unité *<select name="unit" data-qc-list="prodUnits"><option value="tonnes">tonnes</option><option value="voyages">voyages</option><option value="mètres forés">mètres forés</option><option value="heures groupe">heures groupe</option><option value="unités">unités</option></select></label>
 <label class="wide">Commentaire<textarea name="notes" rows="2" maxlength="1000" placeholder="Production, conditions, limitations…"></textarea></label><div class="wide"><button class="action" type="submit">Enregistrer le relevé</button></div></form>`:'<p class="empty">Accès en lecture seule.</p>'}</section>
 <section class="panel"><h3>Déclarer un arrêt / événement</h3>${can?`<form id="ops-event-form" class="shift-form">
 <label>Date *<input name="eventDate" type="date" value="${opsToday()}" required></label><label>Équipement *<select name="machine" required><option value="">Sélectionner un engin</option>${equip}</select></label>
 <label>Type d'événement *<select name="kind"><option>ARRÊT PLANIFIÉ</option><option>ARRÊT NON PLANIFIÉ</option><option>REMISE EN SERVICE</option></select></label><label>Durée (heures) *<input name="durationHours" type="number" min="0" max="744" step=".1" value="0" required></label>
 <label class="wide">Cause / description *<textarea name="reason" rows="3" maxlength="1200" required placeholder="Cause, diagnostic, action, référence OT…"></textarea></label><div class="wide"><button class="action" type="submit">Enregistrer l'événement</button></div></form>`:'<p class="empty">Accès en lecture seule.</p>'}</section></div>
 <section class="panel"><h3>Performance par équipement</h3><div class="table-wrap"><table><thead><tr><th>Équipement</th><th>Marche</th><th>Planifié</th><th>Utilisation</th><th>Production</th></tr></thead><tbody>${rows.machines}</tbody></table></div></section>
 <section class="panel"><h3>Historique des événements d'arrêt</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Équipement</th><th>Type</th><th>Durée</th><th>Cause / description</th><th>Déclaré par</th><th></th></tr></thead><tbody>${rows.events}</tbody></table></div></section>
 <section class="panel"><h3>Historique des relevés de production</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Poste</th><th>Équipement</th><th>Marche</th><th>Planifié</th><th>Production</th><th>Déclaré par</th><th></th></tr></thead><tbody>${rows.logs}</tbody></table></div></section>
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
 const user=window.ACTI_FIREBASE?.auth?.currentUser;if(!user){notify("Session Cloud absente.");return;}
 const data={logDate:String(fd.get("logDate")),shift:String(fd.get("shift")),machine:String(fd.get("machine")),operatingHours:hours,scheduledHours:scheduled,productionQuantity:qty,unit:String(fd.get("unit")),notes:String(fd.get("notes")||""),createdBy:user.email||"",createdByUid:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp(),clientAt:new Date().toISOString()};
 try{const r=await saveOrQueue(opsDb().collection("productionLogs").add(data));await appendAudit("CRÉATION","Relevé de production",data.machine,null,{...data,createdAt:undefined},"Saisie opérationnelle "+data.logDate+" · "+data.shift);notify(r==="ok"?"Relevé de production enregistré.":queuedMessage());form.reset();renderOperations();}
 catch(err){console.error(err);notify("Enregistrement impossible : "+(err.code||err.message));}
}
async function saveEquipmentEvent(e){
 e.preventDefault();const form=e.currentTarget,fd=new FormData(form),duration=Number(fd.get("durationHours"));
 const user=window.ACTI_FIREBASE?.auth?.currentUser;if(!user){notify("Session Cloud absente.");return;}
 const data={eventDate:String(fd.get("eventDate")),machine:String(fd.get("machine")),kind:String(fd.get("kind")),durationHours:duration,reason:String(fd.get("reason")),createdBy:user.email||"",createdByUid:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp(),clientAt:new Date().toISOString()};
 try{const r=await saveOrQueue(opsDb().collection("equipmentEvents").add(data));await appendAudit("CRÉATION","Événement d'exploitation",data.machine,null,{...data,createdAt:undefined},"Événement "+data.kind+" · "+data.eventDate);notify(r==="ok"?"Événement d'exploitation enregistré.":queuedMessage());form.reset();renderOperations();}
 catch(err){console.error(err);notify("Enregistrement impossible : "+(err.code||err.message));}
}
function exportOperationsCsv(d){
 const rows=[["Date","Type","Poste","Machine","Heures marche","Heures planifiées","Production","Unité","Durée arrêt","Cause","Déclaré par"]];
 d.logs.forEach(x=>rows.push([x.logDate,"PRODUCTION",x.shift,x.machine,x.operatingHours,x.scheduledHours,x.productionQuantity,x.unit,"",x.notes,x.createdBy]));
 d.events.forEach(x=>rows.push([x.eventDate,x.kind,"",x.machine,"","","","",x.durationHours,x.reason,x.createdBy]));
 const csv="\ufeff"+rows.map(r=>r.map(v=>csvQ(v)).join(";")).join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="ACTI-FORAGE_operations_"+opsToday()+".csv";a.click();URL.revokeObjectURL(a.href);
}
