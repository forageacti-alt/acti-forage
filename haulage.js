// ACTI-FORAGE GMAO PRO V1.9.0 — cycles de transport des camions miniers.
const HAUL_MAX=5000;
const haulState={rows:[],unsub:null,error:"",range:"30"};
function haulDb(){return window.ACTI_FIREBASE?.db;}
function haulToday(){return localISODate();}
function haulNum(n){return Number(n||0);}
function haulFmt(n){return new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1}).format(n||0);}
function haulCanWrite(){return ["admin","manager","technician"].includes(currentRole);}
function startHaulage(){
 stopHaulage();const db=haulDb();if(!db)return;
 haulState.unsub=db.collection("haulCycles").where("tripDate",">=",sinceISO(95)).orderBy("tripDate","desc").limit(HAUL_MAX).onSnapshot(s=>{
  haulState.rows=s.docs.map(d=>({id:d.id,...d.data()}));haulState.trunc=s.size>=HAUL_MAX;haulState.error="";
  if(currentPage==="haulage")renderHaulage();else if(currentPage==="pilotage")renderPilotage();
 },e=>{console.error("haulCycles",e);haulState.error=e.code==="permission-denied"?"Accès refusé : déployez les règles Firestore V1.9.0.":e.message||"Lecture des cycles impossible.";if(currentPage==="haulage")renderHaulage();});
}
function stopHaulage(){if(haulState.unsub){haulState.unsub();haulState.unsub=null;}haulState.rows=[];haulState.error="";haulState.range="30";}
function haulInRange(date,days){if(!date)return false;const d=new Date(date+"T00:00:00");const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-days+1);return d>=from&&d<=new Date(new Date().setHours(23,59,59,999));}
function haulData(){
 const days=Number(haulState.range)||30,rowsAll=haulState.rows.filter(x=>haulInRange(x.tripDate,days)),rows=rowsAll.filter(x=>!x.voided);
 const totalTrips=rows.length,tonnes=rows.reduce((a,x)=>a+haulNum(x.payloadTonnes),0);
 const totalCycle=rows.reduce((a,x)=>a+haulNum(x.cycleMinutes),0);
 const avgCycle=totalTrips?totalCycle/totalTrips:0;
 const byTruck={};rows.forEach(x=>{const k=x.truckCode||"Non renseigné";if(!byTruck[k])byTruck[k]={truck:k,trips:0,tonnes:0,cycle:0,operators:{}};const b=byTruck[k];b.trips++;b.tonnes+=haulNum(x.payloadTonnes);b.cycle+=haulNum(x.cycleMinutes);b.operators[x.operator||"Non renseigné"]=1;});
 const trucks=Object.values(byTruck).map(x=>({...x,avg:x.trips?x.cycle/x.trips:0,tonnesPerHour:x.cycle?x.tonnes/(x.cycle/60):0})).sort((a,b)=>b.tonnes-a.tonnes);
 const byShift={Jour:{trips:0,tonnes:0},Nuit:{trips:0,tonnes:0}};rows.forEach(x=>{const s=byShift[x.shift]||byShift.Jour;s.trips++;s.tonnes+=haulNum(x.payloadTonnes);});
 return {days,rows,rowsAll,totalTrips,tonnes,avgCycle,trucks,byShift};
}
function renderHaulage(){
 const d=haulData(),can=haulCanWrite();
 const trucks=parc.filter(e=>(e.designation||"").toUpperCase().includes("CAMION")||(e.type||"").toUpperCase().includes("CAMION"));
 const truckOptions=trucks.map(e=>`<option value="${esc(e.code)}">${esc(e.code)} · ${esc(e.marque||"")} ${esc(e.modele||e.designation||"")}</option>`).join("");
 const shovelOptions=parc.filter(e=>(e.designation||"").toUpperCase().includes("PELLE")||(e.type||"").toUpperCase().includes("PELLE")).map(e=>`<option value="${esc(e.code)}">${esc(e.code)} · ${esc(e.designation)}</option>`).join("");
 const rows=d.rowsAll.slice(0,500).map(x=>`<tr${voidStyle(x)} data-date="${esc(x.tripDate||"")}" data-shift="${esc(x.shift||"")}" data-truck="${esc(x.truckCode||"")}" data-shovel="${esc(x.shovelCode||"")}" data-destination="${esc(x.destination||"")}"><td>${esc(x.tripDate||"—")}</td><td>${esc(x.shift||"—")}</td><td><b>${esc(x.truckCode||"—")}</b></td><td>${esc(x.shovelCode||"—")}</td><td>${esc(x.operator||"—")}</td><td>${haulFmt(x.payloadTonnes)} t</td><td>${haulFmt(x.cycleMinutes)} min</td><td>${haulFmt(x.tonnesPerHour)} t/h</td><td>${esc(x.destination||"—")}${voidInfo(x)}</td><td>${voidBtn("haulCycles",x,(x.truckCode||"")+" · "+(x.tripDate||"")+" · "+(x.payloadTonnes||0)+" t")}</td></tr>`).join("")||'<tr><td colspan="10" class="empty">Aucun cycle enregistré pour cette période.</td></tr>';
 const truckRows=d.trucks.map(x=>`<tr><td><b>${esc(x.truck)}</b></td><td>${x.trips}</td><td>${haulFmt(x.tonnes)} t</td><td>${haulFmt(x.avg)} min</td><td>${haulFmt(x.tonnesPerHour)} t/h</td></tr>`).join("")||'<tr><td colspan="5" class="empty">Les rendements apparaîtront après les premiers cycles.</td></tr>';
 content.innerHTML=`<div class="panel-head"><div><h2>Production minière · Cycles des camions</h2><small>Suivi des voyages, tonnage, temps de cycle et rendement par camion.</small></div><select id="haul-range" class="mini"><option value="7"${d.days===7?" selected":""}>7 derniers jours</option><option value="30"${d.days===30?" selected":""}>30 derniers jours</option><option value="90"${d.days===90?" selected":""}>90 derniers jours</option></select></div>
 ${haulState.error?`<div class="notice warn">${esc(haulState.error)}</div>`:""}
 ${haulState.trunc?`<div class="notice warn">Limite de ${HAUL_MAX} cycles atteinte : tonnages possiblement incomplets. Réduisez la période.</div>`:""}
 ${d.rowsAll.length>500?`<div class="notice">L'historique affiche les 500 cycles les plus récents de la période ; les totaux portent sur tous les cycles.</div>`:""}
 <div class="kpis report-kpis"><div class="kpi navy"><label>Voyages enregistrés</label><strong>${d.totalTrips}</strong><small>cycles complets</small></div><div class="kpi green"><label>Tonnage transporté</label><strong>${haulFmt(d.tonnes)} t</strong><small>charge utile déclarée</small></div><div class="kpi blue"><label>Cycle moyen</label><strong>${haulFmt(d.avgCycle)} min</strong><small>tous camions confondus</small></div><div class="kpi orange"><label>Poste jour</label><strong>${d.byShift.Jour.trips} voyages</strong><small>${haulFmt(d.byShift.Jour.tonnes)} tonnes</small></div><div class="kpi navy"><label>Poste nuit</label><strong>${d.byShift.Nuit.trips} voyages</strong><small>${haulFmt(d.byShift.Nuit.tonnes)} tonnes</small></div></div>
 <section class="panel"><h3>Enregistrer un cycle de transport</h3>${can?`<form id="haul-form" class="shift-form">
 <label>Date du voyage *<input name="tripDate" type="date" value="${haulToday()}" required></label><label>Poste *<select name="shift"><option>Jour</option><option>Nuit</option></select></label>
 <label>Camion *<select name="truckCode" required><option value="">Choisir le camion</option>${truckOptions}</select></label><label>Pelle de chargement<select name="shovelCode"><option value="">Non renseignée</option>${shovelOptions}</select></label>
 <label>Conducteur *<input name="operator" maxlength="100" required placeholder="Nom / matricule"></label><label>Destination *<input name="destination" maxlength="100" required placeholder="Zone de déchargement"></label>
 <label>Charge utile (tonnes) *<input name="payloadTonnes" type="number" min="0" max="300" step=".1" required></label><label>Temps d'attente chargement (min)<input name="queueLoadingMin" type="number" min="0" max="600" step=".1" value="0"></label>
 <label>Temps de chargement (min)<input name="loadingMin" type="number" min="0" max="600" step=".1" value="0" required></label><label>Trajet chargé (min)<input name="loadedHaulMin" type="number" min="0" max="600" step=".1" value="0" required></label>
 <label>Déchargement (min)<input name="dumpMin" type="number" min="0" max="600" step=".1" value="0" required></label><label>Retour à vide (min)<input name="emptyReturnMin" type="number" min="0" max="600" step=".1" value="0" required></label>
 <label class="wide">Observations<textarea name="notes" rows="2" maxlength="1000" placeholder="Piste, attente, incident, état du terrain…"></textarea></label><div class="wide"><button class="action" type="submit">Enregistrer le voyage</button></div></form>`:'<p class="empty">Accès en lecture seule.</p>'}</section>
 <section class="panel"><h3>Rendement par camion</h3><div class="table-wrap"><table><thead><tr><th>Camion</th><th>Voyages</th><th>Tonnage</th><th>Cycle moyen</th><th>Rendement</th></tr></thead><tbody>${truckRows}</tbody></table></div></section>
 <section class="panel af-collapsible${afCls("haul")}"><div class="advanced-filter-title"><h3>Historique des cycles</h3><span class="af-actions">${afBtn("haul")}<button class="mini" id="haul-reset" type="button">Réinitialiser</button></span></div>
 <div class="advanced-filter-grid">
 <label>Recherche<input id="haul-search" placeholder="Conducteur, camion, destination…"></label>
 <label>Du<input id="haul-from" type="date"></label><label>Au<input id="haul-to" type="date"></label>
 <label>Poste<select id="haul-shift"><option value="">Tous les postes</option><option>Jour</option><option>Nuit</option></select></label>
 <label>Camion<select id="haul-truck"><option value="">Tous les camions</option>${trucks.map(e=>`<option value="${esc(e.code)}">${esc(e.code)}</option>`).join("")}</select></label>
 <label>Pelle<select id="haul-shovel"><option value="">Toutes les pelles</option>${parc.filter(e=>(e.designation||"").toUpperCase().includes("PELLE")||(e.type||"").toUpperCase().includes("PELLE")).map(e=>`<option value="${esc(e.code)}">${esc(e.code)}</option>`).join("")}</select></label>
 </div><div class="table-wrap"><table id="haul-history"><thead><tr><th>Date</th><th>Poste</th><th>Camion</th><th>Pelle</th><th>Conducteur</th><th>Charge</th><th>Cycle</th><th>Rendement</th><th>Destination</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>
 <div class="report-actions"><button class="action" id="haul-export" type="button">Exporter CSV</button><button class="action" id="haul-print" type="button">Imprimer / PDF</button></div>
 <p class="audit-note">Cycle = attente chargement + chargement + trajet chargé + déchargement + retour à vide. Rendement indicatif = tonnes / durée du cycle en heures. Les valeurs sont déclaratives ; les limites de charge et les règles de production doivent être validées selon les procédures du site et les spécifications du camion.</p>`;
 document.getElementById("haul-range").addEventListener("change",e=>{haulState.range=e.target.value;renderHaulage();});
 const applyHaulFilters=()=>{const q=document.getElementById("haul-search").value.toLowerCase(),from=document.getElementById("haul-from").value,to=document.getElementById("haul-to").value,shift=document.getElementById("haul-shift").value,truck=document.getElementById("haul-truck").value,shovel=document.getElementById("haul-shovel").value;document.querySelectorAll("#haul-history tbody tr[data-date]").forEach(r=>{const okText=r.textContent.toLowerCase().includes(q);r.hidden=!(okText&&(!from||r.dataset.date>=from)&&(!to||r.dataset.date<=to)&&(!shift||r.dataset.shift===shift)&&(!truck||r.dataset.truck===truck)&&(!shovel||r.dataset.shovel===shovel));});};
 ["haul-search","haul-from","haul-to","haul-shift","haul-truck","haul-shovel"].forEach(id=>document.getElementById(id).addEventListener(id==="haul-search"?"input":"change",applyHaulFilters));
 document.getElementById("haul-reset").addEventListener("click",()=>{["haul-search","haul-from","haul-to","haul-shift","haul-truck","haul-shovel"].forEach(id=>document.getElementById(id).value="");applyHaulFilters();});
 document.getElementById("haul-form")?.addEventListener("submit",saveHaulCycle);
 document.getElementById("haul-export").addEventListener("click",()=>exportHaulCsv(d));
 document.getElementById("haul-print").addEventListener("click",()=>window.print());
}
async function saveHaulCycle(e){
 e.preventDefault();const form=e.currentTarget,fd=new FormData(form),user=window.ACTI_FIREBASE?.auth?.currentUser;
 if(!user){notify("Session Cloud absente.");return;}
 const parts=["queueLoadingMin","loadingMin","loadedHaulMin","dumpMin","emptyReturnMin"];
 const vals={};for(const k of parts){const v=Number(fd.get(k)||0);if(!Number.isFinite(v)||v<0||v>600){notify("Vérifiez les durées du cycle.");return;}vals[k]=v;}
 const payload=Number(fd.get("payloadTonnes"));if(!Number.isFinite(payload)||payload<=0||payload>300){notify("La charge doit être comprise entre 0 et 300 tonnes. Vérifiez la valeur selon le modèle exact du camion.");return;}
 const cycleMinutes=parts.reduce((a,k)=>a+vals[k],0);if(cycleMinutes<=0){notify("Le temps total du cycle doit être supérieur à zéro.");return;}
 const data={tripDate:String(fd.get("tripDate")),shift:String(fd.get("shift")),truckCode:String(fd.get("truckCode")),shovelCode:String(fd.get("shovelCode")||""),operator:String(fd.get("operator")).trim(),destination:String(fd.get("destination")).trim(),payloadTonnes:payload,...vals,cycleMinutes,tonnesPerHour:payload/(cycleMinutes/60),notes:String(fd.get("notes")||""),createdBy:user.email||"",createdByUid:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp(),clientAt:new Date().toISOString()};
 if(!data.truckCode||!data.operator||!data.destination){notify("Renseignez le camion, le conducteur et la destination.");return;}
 try{const r=await saveOrQueue(haulDb().collection("haulCycles").add(data));if(typeof appendAudit==="function")await appendAudit("CRÉATION","Cycle camion",data.truckCode,null,{...data,createdAt:undefined},"Voyage "+data.tripDate+" · "+data.payloadTonnes+" t");notify(r==="ok"?"Cycle de transport enregistré.":queuedMessage());form.reset();renderHaulage();}
 catch(err){console.error(err);notify("Enregistrement impossible : "+(err.code||err.message));}
}
function exportHaulCsv(d){
 const cols=["Date","Poste","Camion","Pelle","Conducteur","Destination","Charge_t","Attente_chargement_min","Chargement_min","Trajet_charge_min","Dechargement_min","Retour_vide_min","Cycle_min","Rendement_t_h"];
 const rows=d.rows.map(x=>[x.tripDate,x.shift,x.truckCode,x.shovelCode,x.operator,x.destination,x.payloadTonnes,x.queueLoadingMin,x.loadingMin,x.loadedHaulMin,x.dumpMin,x.emptyReturnMin,x.cycleMinutes,x.tonnesPerHour]);
 const csv="\ufeff"+[cols,...rows].map(r=>r.map(v=>csvQ(v)).join(";")).join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="ACTI-FORAGE_cycles_camions_"+haulToday()+".csv";a.click();URL.revokeObjectURL(a.href);
}
