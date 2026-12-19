// ACTI-FORAGE GMAO PRO V1.7.0 — Relève de poste et rapports opérationnels.
// Les comptes rendus sont historisés dans Firestore (append-only depuis le client).
const shiftState={items:[],unsub:null,error:"",filter:""};
const shiftToday=()=>new Date().toISOString().slice(0,10);
const shiftDateLabel=v=>{if(!v)return "—";const d=new Date(v+"T00:00:00");return isNaN(d)?v:d.toLocaleDateString("fr-FR");};
function startShiftReports(){stopShiftReports();const db=window.ACTI_FIREBASE?.db;if(!db)return;
 shiftState.unsub=db.collection("shiftReports").orderBy("createdAt","desc").limit(150).onSnapshot(s=>{shiftState.items=s.docs.map(d=>({id:d.id,...d.data()}));shiftState.error="";if(currentPage==="shift")renderShift();},e=>{console.error("shiftReports",e);shiftState.error=e.code==="permission-denied"?"Accès refusé : déployez les règles Firestore V1.7.0.":"Lecture des relèves impossible : "+(e.message||e.code);if(currentPage==="shift")renderShift();});
}
function stopShiftReports(){if(shiftState.unsub){shiftState.unsub();shiftState.unsub=null;}shiftState.items=[];shiftState.error="";shiftState.filter="";}
function renderShift(){
 const rows=shiftState.items.filter(x=>!shiftState.filter||[x.shiftDate,x.shift,x.team,x.supervisor,x.machinesStatus,x.workCompleted,x.incidents,x.pending].join(" ").toLowerCase().includes(shiftState.filter.toLowerCase()));
 const body=shiftState.error?`<tr><td colspan="7" class="empty">${esc(shiftState.error)}</td></tr>`:rows.map(x=>`<tr><td>${esc(shiftDateLabel(x.shiftDate))}</td><td><span class="tag ${x.shift==="Nuit"?"warn":"good"}">${esc(x.shift||"—")}</span></td><td>${esc(x.team||"—")}<small class="audit-sub">${esc(x.supervisor||"")}</small></td><td>${esc(x.machinesStatus||"—")}</td><td>${esc(x.workCompleted||"—")}</td><td>${esc(x.incidents||"Aucun")}</td><td>${esc(x.pending||"Aucun")}</td></tr>`).join("")||`<tr><td colspan="7" class="empty">Aucun compte rendu de poste enregistré.</td></tr>`;
 content.innerHTML=`<div class="panel-head"><div><h2>Relève de poste & journal d'exploitation</h2><small>Passation jour/nuit, disponibilité des engins, travaux, incidents et consignes à reprendre.</small></div><button class="action" id="shift-export" type="button">Exporter CSV</button></div>
 <section class="panel shift-form-panel"><h3>＋ Nouveau compte rendu de poste</h3><form id="shift-form" class="shift-form">
 <label>Date du poste *<input name="shiftDate" type="date" value="${shiftToday()}" required></label>
 <label>Poste *<select name="shift" required><option value="Jour">Jour</option><option value="Nuit">Nuit</option></select></label>
 <label>Équipe *<input name="team" maxlength="80" placeholder="Ex. Équipe mécanique A" required></label>
 <label>Chef de poste / superviseur *<input name="supervisor" maxlength="100" placeholder="Nom du responsable" required></label>
 <label class="wide">État des machines et compteurs<textarea name="machinesStatus" maxlength="1800" rows="3" placeholder="Code machine, état, compteur et disponibilité…"></textarea></label>
 <label class="wide">Travaux réalisés<textarea name="workCompleted" maxlength="1800" rows="3" placeholder="Interventions terminées, OT concernés, pièces utilisées…"></textarea></label>
 <label class="wide">Pannes, incidents et sécurité<textarea name="incidents" maxlength="1800" rows="3" placeholder="Incident, machine, heure, mesures prises, déclaration HSE…"></textarea></label>
 <label class="wide">Travaux en attente / consignes au poste suivant<textarea name="pending" maxlength="1800" rows="3" placeholder="Actions à reprendre, pièces attendues, risques et priorités…"></textarea></label>
 <label>Carburant consommé (L)<input name="fuelLitres" type="number" min="0" step="0.1" value="0"></label>
 <label>Heures de travail équipe<input name="teamHours" type="number" min="0" step="0.25" value="0"></label>
 <label class="wide">Observations HSE / environnement<textarea name="safety" maxlength="1200" rows="2" placeholder="Causeries, permis, consignations, presque-accidents…"></textarea></label>
 <div class="wide form-actions"><button class="action" type="submit">Enregistrer la relève</button><small>Compte rendu daté et signé par le compte connecté. Modification/suppression désactivées depuis l'application.</small></div>
 </form></section>
 <div class="panel-head"><div><h3>Historique des relèves</h3><small>${shiftState.items.length} compte(s) rendu(s) chargé(s)</small></div></div>
 <div class="toolbar"><input class="search" id="shift-search" placeholder="Rechercher date, équipe, machine, incident…" value="${esc(shiftState.filter)}"></div>
 <div class="table-wrap"><table><thead><tr><th>Date</th><th>Poste</th><th>Équipe / chef</th><th>État du parc</th><th>Travaux réalisés</th><th>Incidents</th><th>À reprendre</th></tr></thead><tbody>${body}</tbody></table></div>`;
 document.getElementById("shift-form").addEventListener("submit",saveShiftReport);
 document.getElementById("shift-search").addEventListener("input",e=>{shiftState.filter=e.target.value;const p=e.target.selectionStart;renderShift();const el=document.getElementById("shift-search");el.focus();el.setSelectionRange(p,p);});
 document.getElementById("shift-export").addEventListener("click",exportShiftReports);
}
async function saveShiftReport(e){e.preventDefault();const form=e.currentTarget,fd=new FormData(form),user=window.ACTI_FIREBASE?.auth?.currentUser;if(!user)return notify("Session Firebase absente. Reconnectez-vous.");
 const textFields=["machinesStatus","workCompleted","incidents","pending","safety"];
 const doc={shiftDate:String(fd.get("shiftDate")||""),shift:String(fd.get("shift")||""),team:String(fd.get("team")||"").trim(),supervisor:String(fd.get("supervisor")||"").trim(),fuelLitres:Number(fd.get("fuelLitres")||0),teamHours:Number(fd.get("teamHours")||0),createdBy:user.email||"",createdByUid:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp()};
 textFields.forEach(k=>doc[k]=String(fd.get(k)||"").trim());
 if(!doc.shiftDate||!doc.team||!doc.supervisor||doc.fuelLitres<0||doc.teamHours<0)return notify("Vérifiez les champs obligatoires et les quantités.");
 const btn=form.querySelector('[type="submit"]');btn.disabled=true;btn.textContent="Enregistrement…";
 try{const ref=await window.ACTI_FIREBASE.db.collection("shiftReports").add(doc);await appendAudit("CRÉATION","Relève de poste",ref.id,null,{shiftDate:doc.shiftDate,shift:doc.shift,team:doc.team},"Compte rendu de poste enregistré");form.reset();form.querySelector('[name="shiftDate"]').value=shiftToday();notify("Compte rendu de poste enregistré.");}
 catch(err){console.error(err);notify("Enregistrement impossible : "+(err.code||err.message));}
 finally{btn.disabled=false;btn.textContent="Enregistrer la relève";}
}
function exportShiftReports(){const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';const cols=["Date","Poste","Equipe","Superviseur","Etat machines","Travaux réalisés","Incidents","Actions en attente","Carburant L","Heures équipe","HSE","Créé par"];
 const lines=shiftState.items.map(x=>[x.shiftDate,x.shift,x.team,x.supervisor,x.machinesStatus,x.workCompleted,x.incidents,x.pending,x.fuelLitres,x.teamHours,x.safety,x.createdBy]);const csv="\ufeff"+[cols,...lines].map(r=>r.map(q).join(";")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="ACTI-FORAGE_releves-poste_"+shiftToday()+".csv";a.click();URL.revokeObjectURL(a.href);}

async function renderOperationalReports(){
 content.innerHTML=`<div class="panel-head"><div><h2>Rapports de performance & exploitation</h2><small>Indicateurs calculés depuis les registres Firestore disponibles — période sélectionnable.</small></div><button class="action" id="reports-refresh" type="button">Actualiser</button></div><div class="panel report-loading">Chargement des données réelles du projet Firebase…</div>`;
 const btn=document.getElementById("reports-refresh");btn.addEventListener("click",renderOperationalReports);
 const db=window.ACTI_FIREBASE?.db;if(!db){content.querySelector(".report-loading").textContent="Firebase indisponible.";return;}
 try{
  const names=["equipment","breakdowns","workorders","maintenanceCosts","fuelLogs","spareParts","shiftReports"];
  const snaps=await Promise.all(names.map(n=>db.collection(n).limit(600).get()));const d={};names.forEach((n,i)=>d[n]=snaps[i].docs.map(x=>({id:x.id,...x.data()})));
  const total=d.equipment.length,oper=d.equipment.filter(x=>x.etat==="Opérationnelle").length,down=d.equipment.filter(x=>x.etat==="En panne").length,maint=d.equipment.filter(x=>x.etat==="En maintenance").length;
  const openBreak=d.breakdowns.filter(x=>x.statut!=="Résolue").length,openOT=d.workorders.filter(x=>!["Terminé","Annulé"].includes(x.statut)).length;
  const costs=d.maintenanceCosts.reduce((s,x)=>s+Number(x.amount||0),0),fuel=d.fuelLogs.filter(x=>x.product==="Diesel"&&(x.unit||"L")==="L").reduce((s,x)=>s+Number(x.quantity||0),0),low=d.spareParts.filter(x=>Number(x.stock||0)<=Number(x.minStock||0)).length;
  const money=n=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0}).format(n)+" GNF";
  content.innerHTML=`<div class="panel-head"><div><h2>Rapports de performance & exploitation</h2><small>Basé sur ${total} équipement(s), ${d.breakdowns.length} panne(s), ${d.workorders.length} OT et ${d.maintenanceCosts.length} écriture(s) de coût.</small></div><div class="report-actions"><button class="action" id="reports-csv" type="button">Exporter synthèse CSV</button><button class="action" id="reports-print" type="button">Imprimer / PDF</button></div></div>
  <div class="kpis report-kpis"><div class="kpi navy"><label>Équipements enregistrés</label><strong>${total}</strong><small>Parc réel Firestore</small></div><div class="kpi green"><label>Disponibilité instantanée</label><strong>${total?((oper/total)*100).toFixed(1).replace(".",","):"0,0"}%</strong><small>${oper} opérationnels</small></div><div class="kpi red"><label>Engins en panne</label><strong>${down}</strong><small>${maint} en maintenance</small></div><div class="kpi orange"><label>Pannes non résolues</label><strong>${openBreak}</strong><small>Sur ${d.breakdowns.length} déclarations</small></div><div class="kpi blue"><label>Ordres de travail ouverts</label><strong>${openOT}</strong><small>Sur ${d.workorders.length} OT</small></div><div class="kpi navy"><label>Stock sous seuil</label><strong>${low}</strong><small>Références à réapprovisionner</small></div></div>
  <div class="report-grid"><section class="panel"><h3>Coûts de maintenance cumulés</h3><strong class="report-number">${money(costs)}</strong><small>${d.maintenanceCosts.length} écriture(s) enregistrée(s)</small></section><section class="panel"><h3>Diesel enregistré (L)</h3><strong class="report-number">${new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1}).format(fuel)}</strong><small>Somme des ravitaillements Diesel dont l’unité est L</small></section><section class="panel"><h3>Relèves de poste</h3><strong class="report-number">${d.shiftReports.length}</strong><small>Comptes rendus historisés</small></section></div>
  <section class="panel"><h3>État du parc par équipement</h3><div class="table-wrap"><table><thead><tr><th>Code</th><th>Désignation</th><th>Catégorie</th><th>Compteur</th><th>État</th></tr></thead><tbody>${d.equipment.map(x=>`<tr><td>${esc(x.code)}</td><td>${esc(x.designation)}</td><td>${esc(x.categorie||x.category||"—")}</td><td>${esc(x.compteur??"—")} ${esc(x.meterUnit||"")}</td><td>${esc(x.etat)}</td></tr>`).join("")||'<tr><td colspan="5" class="empty">Aucun équipement enregistré.</td></tr>'}</tbody></table></div></section>
  <p class="audit-note">Périmètre : jusqu'à 600 documents récents par collection. La disponibilité affichée est un instantané (opérationnels / parc total), pas une disponibilité calendaire. Les coûts et consommations reflètent uniquement les saisies présentes dans Firestore. MTBF/MTTR restent consultables selon les relevés compteur et durées de panne saisis.</p>`;
  document.getElementById("reports-csv").addEventListener("click",()=>{const rows=[["Indicateur","Valeur"],["Parc total",total],["Opérationnels",oper],["En maintenance",maint],["En panne",down],["Disponibilité instantanée (%)",total?(oper/total*100).toFixed(2):0],["Pannes ouvertes",openBreak],["OT ouverts",openOT],["Coûts cumulés (GNF)",costs],["Diesel enregistré (L)",fuel],["Références sous seuil",low],["Relèves de poste",d.shiftReports.length]];const csv="\ufeff"+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(";")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="ACTI-FORAGE_synthese-performance_"+shiftToday()+".csv";a.click();URL.revokeObjectURL(a.href);});
  document.getElementById("reports-print").addEventListener("click",()=>window.print());
 }catch(err){console.error(err);content.innerHTML=`<div class="panel"><h2>Rapports de performance</h2><p class="empty">Impossible de charger les rapports : ${esc(err.code||err.message)}. Vérifiez les règles Firestore et les collections V1.7.0.</p><button class="action" id="reports-retry">Réessayer</button></div>`;document.getElementById("reports-retry").addEventListener("click",renderOperationalReports);}
}
