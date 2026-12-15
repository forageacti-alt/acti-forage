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
function notify(t){toast.textContent=t;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2400)}
const equipment=[
 ["ACTI-001","FOREUSE","Forage","Opérationnelle","machine-drill.jpg","good"],
 ["ACTI-003","PELLE","Excavatrice","Opérationnelle","machine-excavator.jpg","good"],
 ["ACTI-005","DOZER","Terrassement","En maintenance","machine-dozer.jpg","warn"],
 ["ACTI-007","COMPRESSEUR","Auxiliaire","En panne","machine-compressor.jpg","bad"]
];
function dashboard(){return `
<div class="kpis">
 <div class="kpi navy"><span class="ico">🚜</span><label>Parc total</label><strong>24</strong><small>machines</small></div>
 <div class="kpi green"><span class="ico">✓</span><label>Opérationnelles</label><strong>21</strong><small>87,5 %</small></div>
 <div class="kpi orange"><span class="ico">🔧</span><label>En maintenance</label><strong>2</strong><small>8,3 %</small></div>
 <div class="kpi red"><span class="ico">⚠</span><label>En panne</label><strong>1</strong><small>4,2 %</small></div>
 <div class="kpi blue"><span class="ico">▦</span><label>Maintenance préventive</label><strong>5</strong><small>à venir</small></div>
 <div class="kpi navy"><span class="ico">▤</span><label>Coût maintenance</label><strong style="font-size:21px">12 450 000 GNF</strong><small>↓ -8 %</small></div>
</div>
<div class="charts">
 <section class="panel"><h3>▥ Disponibilité du parc</h3><div class="chart-area"><div class="donut"></div><div class="legend"><span><i class="g"></i>Disponibles　21</span><span><i class="o"></i>Maintenance　2</span><span><i class="r"></i>En panne　1</span></div></div></section>
 <section class="panel"><h3>▧ Évolution des interventions</h3><div class="linechart"><svg viewBox="0 0 430 175" preserveAspectRatio="none"><g stroke="#dce5ef" stroke-width="1"><path d="M35 15V145H415M35 40H415M35 65H415M35 90H415M35 115H415"/><path d="M35 15V145M111 15V145M187 15V145M263 15V145M339 15V145M415 15V145"/></g><g fill="#152f55" font-size="11"><text x="4" y="148">0</text><text x="4" y="118">2</text><text x="4" y="93">4</text><text x="4" y="68">6</text><text x="4" y="43">8</text><text x="35" y="168">Juil</text><text x="102" y="168">Août</text><text x="181" y="168">Sep</text><text x="256" y="168">Oct</text><text x="331" y="168">Nov</text><text x="402" y="168">Déc</text></g><polyline points="35,86 111,58 187,80 263,53 339,48 415,42" fill="none" stroke="#0875ed" stroke-width="3"/><polyline points="35,126 111,105 187,122 263,111 339,94 415,108" fill="none" stroke="#ff9700" stroke-width="3"/><g fill="#0875ed"><circle cx="35" cy="86" r="5"/><circle cx="111" cy="58" r="5"/><circle cx="187" cy="80" r="5"/><circle cx="263" cy="53" r="5"/><circle cx="339" cy="48" r="5"/><circle cx="415" cy="42" r="5"/></g><g fill="#ff9700"><circle cx="35" cy="126" r="5"/><circle cx="111" cy="105" r="5"/><circle cx="187" cy="122" r="5"/><circle cx="263" cy="111" r="5"/><circle cx="339" cy="94" r="5"/><circle cx="415" cy="108" r="5"/></g></svg></div></section>
 <section class="panel category-panel"><h3>♧ Répartition par catégorie</h3><div class="chart-area category"><div class="donut"></div><div class="legend"><span><i style="background:#0875ed"></i>Foreuses　35 %</span><span><i style="background:#ff9800"></i>Pelles　30 %</span><span><i style="background:#4ac47a"></i>Dozers　20 %</span><span><i style="background:#a6afb9"></i>Autres　15 %</span></div></div></section>
</div>
<div class="lower">
 <section class="panel"><div class="panel-head"><h3>♧ État du parc</h3><button class="viewall" data-page="equipment">Voir tout →</button></div><div class="machine-grid">${equipment.map(e=>`<article class="machine"><img src="assets/${e[4]}" alt="${e[1]}"><div><strong>${e[1]}<br>${e[0]}</strong><span class="tag ${e[5]}">${e[3]}</span></div></article>`).join("")}</div></section>
 <section class="panel"><div class="panel-head"><h3>▦ Maintenances à venir</h3><button class="viewall" data-page="maintenance">Voir tout →</button></div><div class="due-list"><div class="due"><div class="due-date">18<small>Déc.</small></div><div class="due-text">Vidange moteur – Pelle ACTI-003 (250 h)</div><span class="due-pill">Dans 1 jour</span></div><div class="due"><div class="due-date">20<small>Déc.</small></div><div class="due-text">Inspection hydraulique – Foreuse ACTI-001</div><span class="due-pill blue">Dans 3 jours</span></div><div class="due"><div class="due-date">22<small>Déc.</small></div><div class="due-text">Remplacement filtres – Dozer ACTI-005</div><span class="due-pill blue">Dans 5 jours</span></div><div class="due"><div class="due-date">25<small>Déc.</small></div><div class="due-text">Contrôle général – Compresseur ACTI-007</div><span class="due-pill blue">Dans 8 jours</span></div></div></section>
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
function render(page="dashboard"){document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===page));if(page==="dashboard"){content.innerHTML=dashboard();return}let p=data[page]||data.equipment;let rows=p[3].length?p[3].map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join("")}</tr>`).join(""):`<tr><td class="empty" colspan="${p[2].length}">Aucune donnée enregistrée pour le moment.</td></tr>`;content.innerHTML=`<div class="panel-head"><div><h2>${p[0]}</h2><small>${p[1]}</small></div></div><div class="toolbar"><input class="search" id="search" placeholder="Rechercher…"><button class="action" data-action="add">+ Ajouter</button><button class="action" data-action="export">Exporter</button></div><div class="table-wrap"><table id="table"><thead><tr>${p[2].map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;document.getElementById("search").addEventListener("input",e=>document.querySelectorAll("#table tbody tr").forEach(r=>r.hidden=!r.innerText.toLowerCase().includes(e.target.value.toLowerCase())))}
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
 else {notify("Si l’installation n’apparaît pas, ouvrez le menu du navigateur puis ‘Installer l’application’ ou ‘Ajouter à l’écran d’accueil’.");}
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
function showApplication(user){loginScreen.hidden=true;application.hidden=false;const profile=document.querySelector(".profile");if(profile){const label=user.displayName||user.email||"Utilisateur";profile.innerHTML='◉ <span><b></b><small>Connecté</small></span>';profile.querySelector("b").textContent=label;}render();}
function showLogin(){application.hidden=true;loginScreen.hidden=false;}
document.getElementById("toggle-password").addEventListener("click",()=>{const field=document.getElementById("login-password");const show=field.type==="password";field.type=show?"text":"password";document.getElementById("toggle-password").setAttribute("aria-label",show?"Masquer le mot de passe":"Afficher le mot de passe");});
document.getElementById("forgot-password").addEventListener("click",async()=>{const email=document.getElementById("login-email").value.trim();if(!email){loginFeedback("Saisissez votre adresse e-mail pour recevoir le lien de réinitialisation.","error");return;}try{if(!window.ACTI_FIREBASE)throw new Error("Firebase n'est pas disponible. Vérifiez la connexion Internet et la configuration.");await window.ACTI_FIREBASE.auth.sendPasswordResetEmail(email);loginFeedback("Un lien de réinitialisation a été envoyé si ce compte existe.","success");}catch(err){loginFeedback(firebaseErrorMessage(err),"error");}});
function firebaseErrorMessage(err){const map={"auth/invalid-email":"Adresse e-mail invalide.","auth/user-not-found":"Aucun compte ne correspond à cette adresse.","auth/wrong-password":"Mot de passe incorrect.","auth/invalid-credential":"Identifiants incorrects.","auth/too-many-requests":"Trop de tentatives. Réessayez plus tard.","auth/network-request-failed":"Erreur réseau. Vérifiez votre connexion Internet.","auth/user-disabled":"Ce compte a été désactivé."};return map[err.code]||err.message||"Connexion impossible. Vérifiez vos identifiants.";}
loginForm.addEventListener("submit",async e=>{e.preventDefault();const email=document.getElementById("login-email").value.trim();const password=document.getElementById("login-password").value;if(!window.ACTI_FIREBASE){loginFeedback("Firebase indisponible. Vérifiez le SDK, la connexion et la configuration.","error");return;}loginButton.disabled=true;loginButton.textContent="Connexion en cours…";try{const persistence=document.getElementById("remember-me").checked?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION;await window.ACTI_FIREBASE.auth.setPersistence(persistence);await window.ACTI_FIREBASE.auth.signInWithEmailAndPassword(email,password);loginFeedback("Connexion réussie.","success");}catch(err){loginFeedback(firebaseErrorMessage(err),"error");}finally{loginButton.disabled=false;loginButton.innerHTML="<span>↪</span> Se connecter";}});
document.addEventListener("acti-firebase-status",e=>{if(e.detail.state==="error"&&!window.ACTI_FIREBASE)loginFeedback("Service de connexion indisponible. Réessayez lorsque Firebase sera accessible.","error");});
if(window.ACTI_FIREBASE){window.ACTI_FIREBASE.auth.onAuthStateChanged(user=>{if(user)showApplication(user);else showLogin();});}else{showLogin();loginFeedback("Chargement de la connexion sécurisée…");}
if("serviceWorker"in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
