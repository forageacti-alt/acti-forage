// ACTI-FORAGE GMAO PRO V2.0.0 — pilotage consolidé de la production minière.
// Les KPI sont calculés uniquement à partir des cycles et relevés réels présents dans Firestore.
const pilotState={logs:[],cycles:[],targets:[],unsubs:[],error:"",range:"30"};
const pilotDb=()=>window.ACTI_FIREBASE?.db;
const pilotToday=()=>localISODate();
const pilotN=v=>Number(v||0);
const pilotFmt=v=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1}).format(v||0);
const pilotCanManage=()=>["admin","manager"].includes(currentRole);
function startPilotage(){
 // V2.3.1 : le tonnage et les heures proviennent de haulState / opsState (listeners partagés, bornés par date) ; seuls les objectifs sont lus ici.
 stopPilotage();const db=pilotDb();if(!db)return;
 pilotState.unsubs.push(db.collection("productionTargets").where("targetDate",">=",sinceISO(95)).orderBy("targetDate","desc").limit(1000).onSnapshot(s=>{
  pilotState.targets=s.docs.map(d=>({id:d.id,...d.data()}));pilotState.error="";
  if(currentPage==="pilotage")renderPilotage();
 },e=>{console.error("productionTargets",e);pilotState.error=e.code==="permission-denied"?"Accès refusé pour productionTargets. Vérifiez les règles Firestore.":(e.message||"Lecture impossible : productionTargets");if(currentPage==="pilotage")renderPilotage();}));
}
function stopPilotage(){pilotState.unsubs.forEach(u=>u&&u());pilotState.unsubs=[];pilotState.logs=[];pilotState.cycles=[];pilotState.targets=[];pilotState.error="";pilotState.range="30";}
function pilotInRange(date,days){if(!date)return false;const d=new Date(date+"T00:00:00");const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-days+1);const to=new Date();to.setHours(23,59,59,999);return d>=from&&d<=to;}
function pilotData(){
 const days=Number(pilotState.range)||30;
 const isTruck=c=>{const e=parc.find(p=>p.code===c);return !!e&&String(e.designation||"").toUpperCase().includes("CAMION");};
 const logs=(opsState.logs||[]).filter(x=>!x.voided&&pilotInRange(x.logDate,days)&&isTruck(x.machine));
 const cycles=(haulState.rows||[]).filter(x=>!x.voided&&pilotInRange(x.tripDate,days));
 const targets=pilotState.targets.filter(x=>pilotInRange(x.targetDate,days));
 const tonnes=cycles.reduce((a,x)=>a+pilotN(x.payloadTonnes),0);
 const targetTonnes=targets.reduce((a,x)=>a+pilotN(x.targetTonnes),0);
 const trips=cycles.length,avgCycle=trips?cycles.reduce((a,x)=>a+pilotN(x.cycleMinutes),0)/trips:0;
 const actualHours=logs.reduce((a,x)=>a+pilotN(x.operatingHours),0);
 const scheduledHours=logs.reduce((a,x)=>a+pilotN(x.scheduledHours),0);
 const byTruck={},byShovel={},byShift={Jour:{tonnes:0,trips:0,target:0},Nuit:{tonnes:0,trips:0,target:0}};
 cycles.forEach(x=>{
  const truck=x.truckCode||"Non renseigné";if(!byTruck[truck])byTruck[truck]={name:truck,tonnes:0,trips:0,cycle:0};
  byTruck[truck].tonnes+=pilotN(x.payloadTonnes);byTruck[truck].trips++;byTruck[truck].cycle+=pilotN(x.cycleMinutes);
  const shovel=x.shovelCode||"Non renseignée";if(shovel!=="Non renseignée"){if(!byShovel[shovel])byShovel[shovel]={name:shovel,tonnes:0,trips:0};byShovel[shovel].tonnes+=pilotN(x.payloadTonnes);byShovel[shovel].trips++;}
  const sh=x.shift==="Nuit"?"Nuit":"Jour";byShift[sh].tonnes+=pilotN(x.payloadTonnes);byShift[sh].trips++;
 });
 targets.forEach(x=>{const sh=x.shift==="Nuit"?"Nuit":"Jour";byShift[sh].target+=pilotN(x.targetTonnes);});
 const pct=targetTonnes>0?tonnes/targetTonnes*100:null;
 return {days,logs,cycles,targets,tonnes,targetTonnes,trips,avgCycle,actualHours,scheduledHours,pct,byTruck:Object.values(byTruck).sort((a,b)=>b.tonnes-a.tonnes),byShovel:Object.values(byShovel).sort((a,b)=>b.tonnes-a.tonnes),byShift};
}
function renderPilotage(){
 const d=pilotData(),can=pilotCanManage();
 const targetPct=d.pct===null?"—":pilotFmt(d.pct)+" %";
 const gap=d.targetTonnes?d.tonnes-d.targetTonnes:null;
 const alert=d.targetTonnes&&d.pct<90;
 const truckRows=d.byTruck.map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${pilotFmt(x.trips)}</td><td>${pilotFmt(x.tonnes)} t</td><td>${pilotFmt(x.trips?x.cycle/x.trips:0)} min</td><td>${pilotFmt(x.trips?x.tonnes/x.trips:0)} t/voyage</td></tr>`).join("")||'<tr><td colspan="5" class="empty">Aucun cycle camion sur la période.</td></tr>';
 const shovelRows=d.byShovel.map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${pilotFmt(x.trips)}</td><td>${pilotFmt(x.tonnes)} t</td><td>${pilotFmt(x.trips?x.tonnes/x.trips:0)} t/voyage</td></tr>`).join("")||'<tr><td colspan="4" class="empty">Aucune pelle associée aux cycles enregistrés.</td></tr>';
 const shiftRows=["Jour","Nuit"].map(sh=>{const x=d.byShift[sh],p=x.target?x.tonnes/x.target*100:null;return `<tr><td><b>Poste ${sh}</b></td><td>${pilotFmt(x.trips)}</td><td>${pilotFmt(x.tonnes)} t</td><td>${pilotFmt(x.target)} t</td><td>${p===null?"—":pilotFmt(p)+" %"}</td></tr>`}).join("");
 const targetRows=d.targets.slice().sort((a,b)=>(b.targetDate||"").localeCompare(a.targetDate||"")).slice(0,40).map(x=>`<tr><td>${esc(x.targetDate||"—")}</td><td>${esc(x.shift||"—")}</td><td>${pilotFmt(x.targetTonnes)} t</td><td>${esc(x.createdBy||"—")}</td></tr>`).join("")||'<tr><td colspan="4" class="empty">Aucun objectif saisi.</td></tr>';
 content.innerHTML=`<div class="panel-head"><div><h2>Pilotage de la production minière</h2><small>Consolidation du tonnage des cycles camions, des objectifs par poste et des heures d'exploitation. Aucun chiffre de démonstration n'est ajouté.</small></div><select id="pilot-range" class="mini"><option value="7"${d.days===7?" selected":""}>7 derniers jours</option><option value="30"${d.days===30?" selected":""}>30 derniers jours</option><option value="90"${d.days===90?" selected":""}>90 derniers jours</option></select></div>
 ${(pilotState.error||haulState.error||opsState.error)?`<div class="notice warn">${esc(pilotState.error||haulState.error||opsState.error)}</div>`:""}
 ${(haulState.trunc||opsState.truncL)?`<div class="notice warn">Limite de lecture atteinte : tonnages possiblement incomplets. Réduisez la période.</div>`:""}
 ${alert?`<div class="notice warn"><b>Écart de production :</b> le tonnage enregistré représente ${pilotFmt(d.pct)} % de l'objectif saisi sur la période, soit un écart de ${pilotFmt(gap)} t.</div>`:""}
 <div class="kpis report-kpis">
 <div class="kpi navy"><label>Tonnage enregistré</label><strong>${pilotFmt(d.tonnes)} t</strong><small>${pilotFmt(d.trips)} voyages saisis</small></div>
 <div class="kpi blue"><label>Objectif cumulé</label><strong>${d.targetTonnes?pilotFmt(d.targetTonnes)+" t":"—"}</strong><small>${d.targetTonnes?"objectifs renseignés":"aucun objectif défini"}</small></div>
 <div class="kpi ${alert?"red":"green"}"><label>Réalisation</label><strong>${targetPct}</strong><small>${gap===null?"comparaison indisponible":(gap>=0?"+":"")+pilotFmt(gap)+" t vs objectif"}</small></div>
 <div class="kpi orange"><label>Cycle moyen</label><strong>${d.trips?pilotFmt(d.avgCycle)+" min":"—"}</strong><small>sur les voyages enregistrés</small></div>
 <div class="kpi navy"><label>Heures de marche camions</label><strong>${pilotFmt(d.actualHours)} h</strong><small>sur ${pilotFmt(d.scheduledHours)} h planifiées</small></div>
 <div class="kpi blue"><label>Rendement camions</label><strong>${d.actualHours?pilotFmt(d.tonnes/d.actualHours)+" t/h":"—"}</strong><small>tonnes des cycles / heures de marche des camions</small></div></div>
 <div class="report-grid"><section class="panel"><h3>Production par poste</h3><div class="table-wrap"><table><thead><tr><th>Équipe</th><th>Voyages</th><th>Réalisé</th><th>Objectif</th><th>Réalisation</th></tr></thead><tbody>${shiftRows}</tbody></table></div></section>
 <section class="panel"><h3>Définir un objectif de tonnage</h3>${can?`<form id="pilot-target-form" class="shift-form">
 <label>Date *<input name="targetDate" type="date" value="${pilotToday()}" required></label><label>Poste *<select name="shift"><option>Jour</option><option>Nuit</option></select></label>
 <label class="wide">Objectif de tonnage (tonnes) *<input name="targetTonnes" type="number" min="0.01" max="1000000" step=".1" required></label>
 <div class="wide"><button class="action" type="submit">Enregistrer l'objectif</button></div></form><small>Un objectif par date et par poste. Une nouvelle saisie remplace l'objectif correspondant.</small>`:'<p class="empty">Seuls les responsables et administrateurs peuvent définir les objectifs.</p>'}</section></div>
 <div class="report-grid"><section class="panel"><h3>Performance des camions</h3><div class="table-wrap"><table><thead><tr><th>Camion</th><th>Voyages</th><th>Tonnage</th><th>Cycle moyen</th><th>Charge moyenne</th></tr></thead><tbody>${truckRows}</tbody></table></div></section>
 <section class="panel"><h3>Performance des pelles associées</h3><div class="table-wrap"><table><thead><tr><th>Pelle</th><th>Voyages associés</th><th>Tonnage associé</th><th>Charge moyenne</th></tr></thead><tbody>${shovelRows}</tbody></table></div></section></div>
 <section class="panel"><div class="panel-head"><div><h3>Historique des objectifs</h3><small>Objectifs journaliers par poste — ${d.targets.length} enregistrement(s) dans la période.</small></div><div><button class="action secondary" id="pilot-export">Exporter CSV</button> <button class="action" id="pilot-print">Imprimer / PDF</button></div></div>
 <div class="table-wrap"><table><thead><tr><th>Date</th><th>Poste</th><th>Objectif</th><th>Saisi par</th></tr></thead><tbody>${targetRows}</tbody></table></div></section>
 <p class="muted">Méthode : le tonnage réel provient exclusivement de haulCycles.payloadTonnes. Les objectifs proviennent de productionTargets. Les heures proviennent de productionLogs (engins de type CAMION uniquement). Les enregistrements annulés sont exclus. Les données sans correspondance ou sans unité compatible ne sont pas additionnées.</p>`;
 document.getElementById("pilot-range").addEventListener("change",e=>{pilotState.range=e.target.value;renderPilotage();});
 const form=document.getElementById("pilot-target-form");
 if(form)form.addEventListener("submit",async e=>{
  e.preventDefault();if(!pilotCanManage())return;
  const fd=new FormData(form),date=String(fd.get("targetDate")||""),shift=String(fd.get("shift")||""),value=Number(fd.get("targetTonnes"));
  if(!date||!["Jour","Nuit"].includes(shift)||!Number.isFinite(value)||value<=0){notify("Vérifiez la date, le poste et l'objectif.");return;}
  const user=window.ACTI_FIREBASE?.auth?.currentUser;if(!user){notify("Session Firebase introuvable.");return;}
  const id=date+"_"+shift.toLowerCase();
  const payload={targetDate:date,shift,targetTonnes:value,createdBy:user.email||"",createdByUid:user.uid,updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
  try{const ref=pilotDb().collection("productionTargets").doc(id);const snap=await ref.get();if(!snap.exists)payload.createdAt=firebase.firestore.FieldValue.serverTimestamp();await ref.set(payload,{merge:true});if(typeof appendAudit==="function")await appendAudit(snap.exists?"MODIFICATION":"CRÉATION","Objectif de production",id,snap.exists?snap.data():null,{...payload,createdAt:undefined,updatedAt:undefined},"Objectif "+date+" · "+shift+" · "+pilotFmt(value)+" t");notify("Objectif de production enregistré.");form.reset();renderPilotage();}
  catch(err){console.error(err);notify("Enregistrement impossible : "+(err.code||err.message));}
 });
 document.getElementById("pilot-export").addEventListener("click",()=>pilotExport(d));
 document.getElementById("pilot-print").addEventListener("click",()=>window.print());
}
function pilotExport(d){
 const rows=[["Indicateur","Valeur"],["Période (jours)",d.days],["Tonnage enregistré (t)",d.tonnes],["Objectif (t)",d.targetTonnes],["Réalisation (%)",d.pct??""],["Voyages",d.trips],["Cycle moyen (min)",d.avgCycle],["Heures de marche camions",d.actualHours],["Heures planifiées camions",d.scheduledHours],[],["Camion","Voyages","Tonnage (t)","Cycle moyen (min)"]];
 d.byTruck.forEach(x=>rows.push([x.name,x.trips,x.tonnes,x.trips?x.cycle/x.trips:0]));
 rows.push([],["Poste","Voyages","Tonnage (t)","Objectif (t)"]);
 ["Jour","Nuit"].forEach(sh=>{const x=d.byShift[sh];rows.push([sh,x.trips,x.tonnes,x.target]);});
 const csv="\ufeff"+rows.map(r=>r.map(v=>csvQ(v)).join(";")).join("\r\n");
 const a=document.createElement("a"),url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.href=url;a.download="ACTI-FORAGE_pilotage_"+pilotToday()+".csv";a.click();URL.revokeObjectURL(url);
}
