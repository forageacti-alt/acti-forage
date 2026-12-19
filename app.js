const content=document.getElementById("content"),toast=document.getElementById("toast");
function updateFirebaseBadge(state, message){
 const badge=document.querySelector(".status");
 if(!badge) return;
 const labels={ready:"Firebase prêt",authenticated:"Firebase connecté",unauthenticated:"Firebase prêt · Non connecté",error:"Firebase indisponible"};
 badge.innerHTML='<i></i>'+ (labels[state] || "Firebase…");
 badge.title=message || "";
 badge.classList.toggle("firebase-error",state==="error");
}
document.addEventListener("acti-firebase-status",e=>updateFirebaseBadge(e.detail.state,e.detail.message));
updateFirebaseBadge("loading","Chargement du SDK Firebase…");
document.getElementById("date").textContent=new Intl.DateTimeFormat("fr-FR",{weekday:"short",day:"2-digit",month:"short",year:"numeric"}).format(new Date())+" · "+new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit"}).format(new Date());
let toastTimer=null;
function notify(t){toast.textContent=t;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),t.length>90?6000:2400)}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]))}
const equipment=[
 ["ACTI-001","FOREUSE","Forage","Opérationnelle","machine-drill.jpg","good"],
 ["ACTI-003","PELLE","Excavatrice","Opérationnelle","machine-excavator.jpg","good"],
 ["ACTI-005","DOZER","Terrassement","En maintenance","machine-dozer.jpg","warn"],
 ["ACTI-007","COMPRESSEUR","Auxiliaire","En panne","machine-compressor.jpg","bad"]
];
function dashboard(){const s=parcStats();const dg=donutGradient([["#16a34a",s.ok],["#ff9800",s.mt],["#e32626",s.pn]],s.t);const cg=donutGradient([["#0875ed",s.cat.Foreuses],["#ff9800",s.cat.Pelles],["#4ac47a",s.cat.Dozers],["#a6afb9",s.cat.Autres]],s.t);return `
<div class="kpis">
 <div class="kpi navy"><span class="ico">🚜</span><label>Parc total</label><strong>${s.t}</strong><small>${s.t>1?"machines":"machine"}</small></div>
 <div class="kpi green"><span class="ico">✓</span><label>Opérationnelles</label><strong>${s.ok}</strong><small>${pct(s.ok,s.t)} %</small></div>
 <div class="kpi orange"><span class="ico">🔧</span><label>En maintenance</label><strong>${s.mt}</strong><small>${pct(s.mt,s.t)} %</small></div>
 <div class="kpi red"><span class="ico">⚠</span><label>En panne</label><strong>${s.pn}</strong><small>${pct(s.pn,s.t)} %</small></div>
 <div class="kpi blue"><span class="ico">▦</span><label>Maintenance préventive</label><strong>${maintenanceState.plans.filter(p=>p.active!==false).filter(p=>maintenanceDue(p).status!=="À jour").length}</strong><small>à traiter · plans actifs</small></div>
 <div class="kpi navy"><span class="ico">▤</span><label>Ordres en cours</label><strong>${(crudState.workorders?.items||[]).filter(x=>x.statut==="En cours").length}</strong><small>Interventions actives</small></div>
</div>
<div class="charts">
 <section class="panel"><h3>▥ Disponibilité du parc</h3><div class="chart-area"><div class="donut dyn" style="background:${dg};--pct:'${s.t?pct(s.ok,s.t)+" %":"—"}'"></div><div class="legend"><span><i class="g"></i>Disponibles　${s.ok}</span><span><i class="o"></i>Maintenance　${s.mt}</span><span><i class="r"></i>En panne　${s.pn}</span></div></div></section>
 <section class="panel"><h3>▧ Évolution des interventions</h3><div class="linechart"><svg viewBox="0 0 430 175" preserveAspectRatio="none"><g stroke="#dce5ef" stroke-width="1" fill="none"><path d="M35 15V145H415M35 40H415M35 65H415M35 90H415M35 115H415"/><path d="M35 15V145M111 15V145M187 15V145M263 15V145M339 15V145M415 15V145"/></g><g fill="#152f55" font-size="11"><text x="4" y="148">0</text><text x="4" y="118">2</text><text x="4" y="93">4</text><text x="4" y="68">6</text><text x="4" y="43">8</text><text x="35" y="168">Juil</text><text x="102" y="168">Août</text><text x="181" y="168">Sep</text><text x="256" y="168">Oct</text><text x="331" y="168">Nov</text><text x="402" y="168">Déc</text></g><polyline points="35,86 111,58 187,80 263,53 339,48 415,42" fill="none" stroke="#0875ed" stroke-width="3"/><polyline points="35,126 111,105 187,122 263,111 339,94 415,108" fill="none" stroke="#ff9700" stroke-width="3"/><g fill="#0875ed"><circle cx="35" cy="86" r="5"/><circle cx="111" cy="58" r="5"/><circle cx="187" cy="80" r="5"/><circle cx="263" cy="53" r="5"/><circle cx="339" cy="48" r="5"/><circle cx="415" cy="42" r="5"/></g><g fill="#ff9700"><circle cx="35" cy="126" r="5"/><circle cx="111" cy="105" r="5"/><circle cx="187" cy="122" r="5"/><circle cx="263" cy="111" r="5"/><circle cx="339" cy="94" r="5"/><circle cx="415" cy="108" r="5"/></g></svg></div></section>
 <section class="panel category-panel"><h3>♧ Répartition par catégorie</h3><div class="chart-area category"><div class="donut" style="background:${cg};--cat:'${s.t}\\AMachine${s.t>1?"s":""}'"></div><div class="legend"><span><i style="background:#0875ed"></i>Foreuses　${pct(s.cat.Foreuses,s.t)} %</span><span><i style="background:#ff9800"></i>Pelles　${pct(s.cat.Pelles,s.t)} %</span><span><i style="background:#4ac47a"></i>Dozers　${pct(s.cat.Dozers,s.t)} %</span><span><i style="background:#a6afb9"></i>Autres　${pct(s.cat.Autres,s.t)} %</span></div></div></section>
</div>
<div class="lower">
 <section class="panel"><div class="panel-head"><h3>♧ État du parc</h3><button class="viewall" data-page="equipment">Voir tout →</button></div><div class="machine-grid">${parc.slice(0,4).map(e=>`<article class="machine"><img src="${eqImage(e.designation)}" alt="${esc(e.designation)}"><div><strong>${esc(e.designation)}<br>${esc(e.code)}</strong><span class="tag ${EQ_TAG[e.etat]||""}">${esc(e.etat)}</span></div></article>`).join("")||`<p class="empty">${esc(parcError)||"Aucune machine enregistrée."}</p>`}</div></section>
 <section class="panel"><div class="panel-head"><h3>▦ Échéances de maintenance</h3><button class="viewall" data-page="maintenance">Voir tout →</button></div><div class="due-list">${maintenanceState.plans.filter(p=>p.active!==false).map(p=>({p,d:maintenanceDue(p)})).filter(x=>x.d.status!=="À jour").slice(0,5).map(({p,d})=>`<div class="due"><div class="due-date">${d.dueD?d.dueD.slice(8,10):"H"}<small>${d.dueD?d.dueD.slice(5,7):"H"}</small></div><div class="due-text">${esc(p.title)} – ${esc(p.machine)}${d.dueH!==null?" ("+d.dueH+" h)":""}</div><span class="due-pill ${d.status==="En retard"?"":"blue"}">${d.status}</span></div>`).join("")||"<p class=empty>Aucune échéance urgente enregistrée.</p>"}</div></section>
 <section class="panel activity-panel"><div class="panel-head"><h3>◷ Activités récentes</h3><button class="viewall" data-page="workorders">Voir tout →</button></div><div class="activity-list"><div class="activity-item"><div><b>17/12/2026 – 14:20</b>Réparation terminée – ACTI-003 (2h 15min)</div></div><div class="activity-item"><div><b>17/12/2026 – 13:50</b>Pièces sorties du stock (Filtres hydrauliques x2)</div></div><div class="activity-item"><div><b>17/12/2026 – 11:30</b>Panne déclarée – ACTI-007 (Compresseur)</div></div><div class="activity-item"><div><b>17/12/2026 – 09:15</b>Maintenance préventive – ACTI-001</div></div></div></section>
</div>`}
const data={
equipment:["Parc machines","Registre des équipements du parc ACTI-FORAGE.",["Code","Désignation","Catégorie","Compteur","État"],equipment.map(e=>[e[0],e[1],e[2],"—",e[3]])],
maintenance:["Maintenance","Programmes préventifs et interventions correctives.",["Machine","Opération","Échéance","Type","Statut"],[["ACTI-003","Vidange moteur","18/12/2026","Préventive","À venir"],["ACTI-001","Inspection hydraulique","20/12/2026","Préventive","Planifiée"]]],
workorders:["Ordres de travail","Création et suivi des travaux de maintenance.",["Référence","Machine","Travail","Responsable","Statut"],[["OT-2026-001","ACTI-003","Réparation hydraulique","Équipe mécanique","En cours"]]],
breakdowns:["Pannes","Déclarations, diagnostics et résolution des incidents.",["Référence","Machine","Incident","Priorité","Statut"],[["PAN-001","ACTI-007","Défaut compresseur","Haute","À diagnostiquer"]]],
parts:["Pièces de rechange","Gestion du magasin et des stocks de pièces.",["Référence","Désignation","Stock","Seuil","État"],[["FIL-001","Filtre à huile","1","2","Stock critique"]]],
fuel:["Carburant & lubrifiants","Suivi des consommations et ravitaillements.",["Date","Machine","Produit","Quantité","Compteur"],[["17/12/2026","ACTI-001","Diesel","350 L","2 450 h"]]],
tires:["Pneumatiques","Suivi des pneus et contrôles périodiques.",["Machine","Position","Référence","État"],[]],
technicians:["Techniciens","Gestion de l'équipe technique.",["Nom","Spécialité","Téléphone","Statut"],[]],
operators:["Opérateurs","Conducteurs et affectations des machines.",["Nom","Machine","Habilitation","Équipe"],[]],
reports:["Rapports","Indicateurs de performance et états imprimables.",["Rapport","Période","Statut"],[["Disponibilité du parc","Mensuelle","À générer"],["Coûts de maintenance","Mensuelle","À générer"]]],
admin:["Administration","Gestion des comptes, rôles et paramètres.",["Profil","Droits principaux"],[["Administrateur","Accès complet"],["Responsable maintenance","Gestion du parc et des interventions"],["Technicien","Ordres de travail et pannes"]]]
};
function render(page="dashboard"){if(currentRole&&!canPage(page))page="dashboard";currentPage=page;document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===page));if(page==="dashboard"){content.innerHTML=dashboard();return}if(page==="equipment"){renderEquipment();return}if(page==="maintenance"){renderMaintenance();return}if(page==="admin"){renderSettings();return}if(page==="audit"){renderAudit();return}if(page==="shift"){renderShift();return}if(page==="operations"){renderOperations();return}if(page==="haulage"){renderHaulage();return}if(page==="pilotage"){renderPilotage();return}if(page==="reports"){renderOperationalReports();return}if(CRUD[page]){renderCrud(page);return}let p=data[page]||data.equipment;let rows=p[3].length?p[3].map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join("")}</tr>`).join(""):`<tr><td class="empty" colspan="${p[2].length}">Aucune donnée enregistrée pour le moment.</td></tr>`;content.innerHTML=`<div class="panel-head"><div><h2>${p[0]}</h2><small>${p[1]}</small></div></div><div class="toolbar"><input class="search" id="search" placeholder="Rechercher…"><button class="action" data-action="add">+ Ajouter</button><button class="action" data-action="export">Exporter</button></div><div class="table-wrap"><table id="table"><thead><tr>${p[2].map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;document.getElementById("search").addEventListener("input",e=>document.querySelectorAll("#table tbody tr").forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(e.target.value.toLowerCase())))}
document.addEventListener("click",e=>{let nav=e.target.closest("[data-page]");if(nav){render(nav.dataset.page);document.getElementById("sidebar").classList.remove("open")}let a=e.target.closest("[data-action]")?.dataset.action;if(a==="add")notify("Le formulaire de saisie sera activé dans la prochaine étape.");if(a==="export")notify("L'export sera activé après connexion à la base de données.");});
document.getElementById("hamburger").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("notifications").addEventListener("click",()=>notify("3 notifications de démonstration."));
// Installation de l'application (PWA) sur les appareils compatibles.
let deferredInstallPrompt=null;
const installButtons=[document.getElementById("install-app-login"),document.getElementById("install-app-top")].filter(Boolean);
function isAppInstalled(){return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone===true;}
function setInstallButtonLabel(label){installButtons.forEach(b=>{b.innerHTML='<span>⬇</span> '+label;});}
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();deferredInstallPrompt=event;setInstallButtonLabel("Installer l’application");});
window.addEventListener("appinstalled",()=>{deferredInstallPrompt=null;setInstallButtonLabel("Application installée");notify("ACTI-FORAGE GMAO PRO est installée sur cet appareil.");});
async function installActiApp(){
 if(isAppInstalled()){notify("ACTI-FORAGE GMAO PRO est déjà installée.");return;}
 if(deferredInstallPrompt){deferredInstallPrompt.prompt();const choice=await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;if(choice&&choice.outcome==="accepted")notify("Installation lancée. Retrouvez ACTI-FORAGE sur votre appareil.");else notify("Installation annulée. Vous pourrez réessayer.");return;}
 const ua=navigator.userAgent||"";
 if(/iPhone|iPad|iPod/i.test(ua)){notify("Sur iPhone/iPad : ouvrez Partager puis ‘Sur l’écran d’accueil’. ");}
 else if(!window.isSecureContext){notify("Pour installer l’application, ouvrez-la via HTTPS ou localhost.");}
 else {showInstallHelp();}
}
async function showInstallHelp(){
 const ua=navigator.userAgent,ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 const browser=/SamsungBrowser/.test(ua)?"Samsung Internet":/Firefox|FxiOS/.test(ua)?"Firefox":/EdgA|EdgiOS/.test(ua)?"Edge":/OPR|Opera/.test(ua)?"Opera":/CriOS|Chrome/.test(ua)?"Chrome":/Safari/.test(ua)?"Safari":"navigateur inconnu";
 let man="?",sw="?";
 try{const r=await fetch("manifest.webmanifest",{cache:"no-store"});man=r.ok?"OK ("+(r.headers.get("content-type")||"type ?")+")":"ERREUR "+r.status;}catch(e){man="inaccessible";}
 try{const regs=await navigator.serviceWorker.getRegistrations();sw=regs.length?(navigator.serviceWorker.controller?"actif":"installé, rechargez la page"):"non enregistré";}catch(e){sw="non supporté";}
 const steps=ios?"<li>Utilisez <b>Safari</b> (pas Chrome).</li><li>Touchez <b>Partager</b> (carré avec flèche).</li><li>Choisissez <b>Sur l’écran d’accueil</b>.</li>"
  :"<li>Ouvrez le site dans un onglet <b>normal</b> (la navigation privée n’autorise pas l’installation).</li><li>Menu <b>⋮</b> du navigateur → <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>.</li><li>Si l’option est absente : rechargez la page 2 fois, puis réessayez (le service worker doit être actif).</li><li>Chrome bloque parfois la fenêtre après un refus : utilisez alors le menu ⋮.</li>";
 const m=document.createElement("div");m.className="modal-back";m.id="eq-modal";
 m.innerHTML='<div class="modal"><h3>Installer ACTI-FORAGE GMAO PRO</h3><p>Le navigateur n’a pas proposé l’installation automatique. Installez-la à la main :</p><ol class="install-steps">'+steps+'</ol><p class="install-diag"><b>Diagnostic</b> — Navigateur : '+browser+' · HTTPS : '+(window.isSecureContext?"oui":"NON")+' · Manifeste : '+man+' · Service worker : '+sw+'</p><div class="modal-actions"><button type="button" class="action" data-eq-cancel>Fermer</button></div></div>';
 document.body.appendChild(m);m.addEventListener("click",ev=>{if(ev.target===m||ev.target.closest("[data-eq-cancel]"))m.remove();});
}
installButtons.forEach(button=>button.addEventListener("click",installActiApp));
if(isAppInstalled())setInstallButtonLabel("Application installée");

// Authentification Firebase : l'application reste masquée tant que l'utilisateur n'est pas connecté.
const loginScreen=document.getElementById("login-screen");
const application=document.getElementById("application");
const loginForm=document.getElementById("login-form");
const loginMessage=document.getElementById("login-message");
const loginButton=loginForm.querySelector('button[type="submit"]');
function loginFeedback(message,type=""){loginMessage.textContent=message;loginMessage.className="login-message "+type;}
async function showApplication(user){
 loginFeedback("Vérification du profil…");
 let role=null,readError=null,profileData=null;
 try{const snap=await window.ACTI_FIREBASE.db.collection("users").doc(user.uid).get();profileData=snap.exists?snap.data():null;role=profileData?profileData.role:null;}
 catch(err){console.error(err);readError=err;}
 if(!window.ACTI_FIREBASE.auth.currentUser)return; // déconnecté pendant la vérification
 if(profileData&&profileData.active===false){
  await window.ACTI_FIREBASE.auth.signOut().catch(()=>{});
  loginFeedback("Ce compte est désactivé. Contactez l'administrateur ACTI-FORAGE.","error");
  return;
 }
 if(!ROLES[role]){
  await window.ACTI_FIREBASE.auth.signOut().catch(()=>{});
  loginFeedback(readError?(readError.code==="permission-denied"?"Lecture du profil refusée : les règles Firestore ne sont pas à jour. Déployez firestore.rules.":"Impossible de lire le profil ("+(readError.code||readError.message)+"). Vérifiez que Firestore est créé et la connexion."):"Votre compte n'a pas de rôle attribué. Contactez l'administrateur ACTI-FORAGE (UID : "+user.uid+").","error");
  return;
 }
 currentRole=role;
 appendAudit("CONNEXION","Authentification",user.uid,null,{email:user.email,role},"Ouverture de session");
 document.querySelectorAll(".nav").forEach(b=>b.hidden=!canPage(b.dataset.page));
 loginMessage.textContent="";
 loginScreen.hidden=true;application.hidden=false;
 const profile=document.querySelector(".profile");
 if(profile){profile.innerHTML='◉ <span><b></b><small></small></span>';profile.querySelector("b").textContent=(profileData&&profileData.displayName)||user.displayName||user.email||"Utilisateur";profile.querySelector("small").textContent=ROLES[role]+" · Se déconnecter";}
 startParc();startCruds();startSettings();startAudit();maintenanceStart();startShiftReports();startOperations();startHaulage();startPilotage();
 if(role==="admin"&&profileData&&(!profileData.email||!profileData.displayName)){ // le premier admin créé à la main complète son profil
  window.ACTI_FIREBASE.db.collection("users").doc(user.uid).update({email:profileData.email||user.email||"",displayName:profileData.displayName||user.displayName||"Administrateur"}).catch(()=>{});
 }
 render();
}
function showLogin(){stopParc();stopSettings();stopCruds();stopAudit();maintenanceStop();stopShiftReports();stopOperations();stopHaulage();stopPilotage();currentRole=null;document.querySelectorAll(".nav").forEach(b=>b.hidden=false);application.hidden=true;loginScreen.hidden=false;content.innerHTML="";document.getElementById("sidebar").classList.remove("open");document.getElementById("login-password").value="";}
document.querySelector(".profile").addEventListener("click",async()=>{if(!window.ACTI_FIREBASE||!window.ACTI_FIREBASE.auth.currentUser)return;if(!confirm("Se déconnecter de GMAO PRO ?"))return;try{await appendAudit("DÉCONNEXION","Authentification",window.ACTI_FIREBASE.auth.currentUser.uid,null,null,"Fermeture de session");await window.ACTI_FIREBASE.auth.signOut();loginFeedback("Vous avez été déconnecté.","success");}catch(err){notify("Déconnexion impossible : "+firebaseErrorMessage(err));}});
document.getElementById("toggle-password").addEventListener("click",()=>{const field=document.getElementById("login-password");const show=field.type==="password";field.type=show?"text":"password";document.getElementById("toggle-password").setAttribute("aria-label",show?"Masquer le mot de passe":"Afficher le mot de passe");});
document.getElementById("forgot-password").addEventListener("click",async()=>{const email=document.getElementById("login-email").value.trim();if(!email){loginFeedback("Saisissez votre adresse e-mail pour recevoir le lien de réinitialisation.","error");return;}try{if(!window.ACTI_FIREBASE)throw new Error("Firebase n'est pas disponible. Vérifiez la connexion Internet et la configuration.");await window.ACTI_FIREBASE.auth.sendPasswordResetEmail(email);loginFeedback("Un lien de réinitialisation a été envoyé si ce compte existe.","success");}catch(err){loginFeedback(firebaseErrorMessage(err),"error");}});
function firebaseErrorMessage(err){const map={"auth/invalid-email":"Adresse e-mail invalide.","auth/user-not-found":"Aucun compte ne correspond à cette adresse.","auth/wrong-password":"Mot de passe incorrect.","auth/invalid-credential":"Identifiants incorrects.","auth/too-many-requests":"Trop de tentatives. Réessayez plus tard.","auth/network-request-failed":"Erreur réseau. Vérifiez votre connexion Internet.","auth/user-disabled":"Ce compte a été désactivé."};return map[err.code]||err.message||"Connexion impossible. Vérifiez vos identifiants.";}
loginForm.addEventListener("submit",async e=>{e.preventDefault();const email=document.getElementById("login-email").value.trim();const password=document.getElementById("login-password").value;if(!window.ACTI_FIREBASE){loginFeedback("Firebase indisponible. Vérifiez le SDK, la connexion et la configuration.","error");return;}loginButton.disabled=true;loginButton.textContent="Connexion en cours…";try{const persistence=document.getElementById("remember-me").checked?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION;await window.ACTI_FIREBASE.auth.setPersistence(persistence);await window.ACTI_FIREBASE.auth.signInWithEmailAndPassword(email,password);document.getElementById("login-password").value="";}catch(err){loginFeedback(firebaseErrorMessage(err),"error");}finally{loginButton.disabled=false;loginButton.innerHTML="<span>↪</span> Se connecter";}});
document.addEventListener("acti-firebase-status",e=>{if(e.detail.state==="error"&&!window.ACTI_FIREBASE)loginFeedback("Service de connexion indisponible. Réessayez lorsque Firebase sera accessible.","error");});
if(window.ACTI_FIREBASE){window.ACTI_FIREBASE.auth.onAuthStateChanged(user=>{if(user)showApplication(user);else showLogin();});}else{showLogin();loginFeedback("Service de connexion indisponible. Vérifiez votre connexion Internet puis rechargez la page.","error");}
if("serviceWorker"in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
