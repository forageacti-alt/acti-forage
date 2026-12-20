// Journal de traçabilité ACTI-FORAGE : événements append-only côté client.
const auditState={items:[],unsub:null,error:"",filter:"",limit:500};
function auditActor(){const u=window.ACTI_FIREBASE?.auth?.currentUser;return {uid:u?.uid||"",email:u?.email||"",name:u?.displayName||u?.email||"Utilisateur",role:currentRole||""};}
async function appendAudit(action,entity,entityId,before=null,after=null,details=""){
 const db=window.ACTI_FIREBASE?.db;if(!db)return;
 const actor=auditActor();if(!actor.uid)return;
 const clean=v=>v==null?null:JSON.parse(JSON.stringify(v,(k,x)=>x&&typeof x.toDate==="function"?x.toDate().toISOString():x));
 try{
  const p=db.collection("audit_logs").add({action,entity,entityId:String(entityId||""),before:clean(before),after:clean(after),details:String(details||""),actor,createdAt:firebase.firestore.FieldValue.serverTimestamp(),clientAt:new Date().toISOString()});
  p.catch(e=>{console.error("Journal audit non enregistré",e);notify("Attention : journal de traçabilité indisponible. Vérifiez les règles Firestore.");});
  await Promise.race([p.catch(()=>{}),new Promise(r=>setTimeout(r,2500))]); // hors-ligne : l'entrée reste en file d'attente locale
 }catch(e){console.error("Journal audit",e);}
}
function startAudit(){stopAudit();const db=window.ACTI_FIREBASE?.db;if(!db)return;if(currentRole!=="admin"&&currentRole!=="manager")return;
 auditState.unsub=db.collection("audit_logs").orderBy("createdAt","desc").limit(auditState.limit).onSnapshot(s=>{auditState.items=s.docs.map(d=>({id:d.id,...d.data()}));auditState.error="";if(currentPage==="audit")renderAudit();},e=>{console.error(e);auditState.error=e.code==="permission-denied"?"Accès au journal refusé. Déployez les règles Firestore mises à jour.":"Lecture du journal impossible : "+(e.message||e.code);if(currentPage==="audit")renderAudit();});
}
function stopAudit(){if(auditState.unsub){auditState.unsub();auditState.unsub=null;}auditState.items=[];auditState.error="";auditState.filter="";}
function auditDate(v){if(!v)return "En attente";const d=v.toDate?v.toDate():new Date(v);return isNaN(d)?"—":new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"medium"}).format(d);}
function renderAudit(){const rows=auditState.items.filter(x=>!auditState.filter||[x.actor?.name,x.actor?.email,x.action,x.entity,x.entityId,x.details].join(" ").toLowerCase().includes(auditState.filter.toLowerCase()));
 const body=auditState.error?`<tr><td colspan="6" class="empty">${esc(auditState.error)}</td></tr>`:rows.map(x=>`<tr><td>${esc(auditDate(x.createdAt||x.clientAt))}</td><td>${esc(x.actor?.name||x.actor?.email||"—")}<small class="audit-sub">${esc(x.actor?.role||"")}</small></td><td><span class="tag ${x.action==="SUPPRESSION"?"bad":x.action==="CRÉATION"?"good":"warn"}">${esc(x.action)}</span></td><td>${esc(x.entity)}</td><td>${esc(x.entityId)}</td><td>${esc(x.details||"")}<details class="audit-detail"><summary>Voir les valeurs</summary><pre>${esc(JSON.stringify({avant:x.before,apres:x.after},null,2))}</pre></details></td></tr>`).join("")||`<tr><td colspan="6" class="empty">Aucune opération journalisée.</td></tr>`;
 content.innerHTML=`<div class="panel-head"><div><h2>Traçabilité & journal d’audit</h2><small>${auditState.items.length} événements chargés (export CSV = événements chargés) · conservation selon votre politique de sauvegarde</small></div></div><div class="toolbar"><input class="search" id="audit-search" placeholder="Rechercher utilisateur, action, machine…" value="${esc(auditState.filter)}"><button class="action" id="audit-export" type="button">Exporter CSV</button></div><div class="table-wrap"><table><thead><tr><th>Date & heure</th><th>Utilisateur</th><th>Action</th><th>Module</th><th>Référence</th><th>Détails</th></tr></thead><tbody>${body}</tbody></table></div>${auditState.items.length>=auditState.limit?`<div class="toolbar"><button class="action ghost" id="audit-more" type="button">Charger ${auditState.limit} événements de plus</button></div>`:""}<p class="audit-note">Les entrées sont créées sans fonction de modification/suppression dans l’application. Pour une preuve d’audit inviolable, faire transiter les écritures par une fonction serveur sécurisée.</p>`;
 document.getElementById("audit-search").addEventListener("input",e=>{auditState.filter=e.target.value;const pos=e.target.selectionStart;renderAudit();const el=document.getElementById("audit-search");el.focus();el.setSelectionRange(pos,pos);});
 document.getElementById("audit-export").addEventListener("click",exportAudit);
 document.getElementById("audit-more")?.addEventListener("click",()=>{auditState.limit+=500;startAudit();});
}
function exportAudit(){const q=v=>csvQ(v);const cols=["Date","Utilisateur","Email","Rôle","Action","Module","Référence","Détails"];
 const lines=auditState.items.map(x=>[auditDate(x.createdAt||x.clientAt),x.actor?.name,x.actor?.email,x.actor?.role,x.action,x.entity,x.entityId,x.details]);
 const csv="\ufeff"+[cols,...lines].map(r=>r.map(q).join(";")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="journal-audit-"+localISODate()+".csv";a.click();URL.revokeObjectURL(a.href);
}
