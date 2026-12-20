const content=document.getElementById("content"),toast=document.getElementById("toast");
function updateFirebaseBadge(state, message){
 const badge=document.querySelector(".status");
 if(!badge) return;
 if(!navigator.onLine&&state!=="error"){badge.innerHTML='<i></i>Hors-ligne';badge.title="Les saisies sont conservées sur l'appareil et envoyées au retour du réseau.";badge.classList.add("firebase-error");return;}
 const labels={ready:"Cloud prêt",authenticated:"Cloud connecté",unauthenticated:"Cloud prêt · Non connecté",error:"Cloud indisponible"};
 badge.innerHTML='<i></i>'+ (labels[state] || "Cloud…");
 badge.title=message || "";
 badge.classList.toggle("firebase-error",state==="error");
}
document.addEventListener("acti-firebase-status",e=>updateFirebaseBadge(e.detail.state,e.detail.message));
["online","offline"].forEach(ev=>window.addEventListener(ev,()=>{const st=window.ACTI_FIREBASE_STATUS||{};updateFirebaseBadge(st.state||"loading",st.message);if(ev==="online")notify("Connexion rétablie : synchronisation en cours.");}));
updateFirebaseBadge("loading","Chargement du SDK Cloud…");
document.getElementById("date").textContent=new Intl.DateTimeFormat("fr-FR",{weekday:"short",day:"2-digit",month:"short",year:"numeric"}).format(new Date())+" · "+new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit"}).format(new Date());
let toastTimer=null;
function notify(t){toast.textContent=t;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),t.length>90?6000:2400)}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]))}

// ===== V2.3.1 : indicateurs du tableau de bord calculés sur les données réelles =====
function itemDay(i){const v=i.dateDeclaration||i.date||(i.createdAt&&i.createdAt.toDate?localISODate(i.createdAt.toDate()):"");return String(v||"").slice(0,10);}
function monthlySeries(){
  const now=new Date(),months=[];
  for(let k=5;k>=0;k--){const d=new Date(now.getFullYear(),now.getMonth()-k,1);months.push({key:d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"),label:new Intl.DateTimeFormat("fr-FR",{month:"short"}).format(d),b:0,w:0});}
  const idx=Object.fromEntries(months.map((m,i)=>[m.key,i]));
  (crudState.breakdowns?.items||[]).forEach(x=>{const m=idx[itemDay(x).slice(0,7)];if(m!==undefined)months[m].b++;});
  (crudState.workorders?.items||[]).forEach(x=>{const m=idx[itemDay(x).slice(0,7)];if(m!==undefined)months[m].w++;});
  return months;
}
function interventionChartPanel(){
  const ms=monthlySeries(),max=Math.max(4,...ms.map(m=>Math.max(m.b,m.w))),step=Math.ceil(max/4),top=step*4;
  const X=i=>35+i*76,Y=v=>145-(v/top)*130;
  const line=k=>ms.map((m,i)=>X(i)+","+Y(m[k]).toFixed(1)).join(" ");
  const dots=(k,c)=>ms.map((m,i)=>`<circle cx="${X(i)}" cy="${Y(m[k]).toFixed(1)}" r="5" fill="${c}"/>`).join("");
  const ylabels=[0,1,2,3,4].map(n=>`<text x="4" y="${(148-n*32.5).toFixed(0)}">${n*step}</text>`).join("");
  const xlabels=ms.map((m,i)=>`<text x="${Math.max(2,X(i)-10)}" y="168">${esc(m.label)}</text>`).join("");
  const empty=!ms.some(m=>m.b||m.w);
  return `<section class="panel"><h3>▧ Évolution des interventions</h3><div class="linechart"><svg viewBox="0 0 430 175" preserveAspectRatio="none"><g stroke="#dce5ef" stroke-width="1" fill="none"><path d="M35 15V145H415M35 47H415M35 80H415M35 112H415"/></g><g fill="#152f55" font-size="11">${ylabels}${xlabels}</g><polyline points="${line("b")}" fill="none" stroke="#0875ed" stroke-width="3"/><polyline points="${line("w")}" fill="none" stroke="#ff9700" stroke-width="3"/>${dots("b","#0875ed")}${dots("w","#ff9700")}</svg></div><small class="chart-note"><b style="color:#0875ed">●</b> Pannes déclarées &nbsp; <b style="color:#ff9700">●</b> Ordres de travail créés${empty?" — aucune donnée sur les 6 derniers mois":""}</small></section>`;
}
function recentActivityHtml(){
  const fmt=v=>{try{const d=v&&v.toDate?v.toDate():new Date(v);return isNaN(d)?"—":new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"short"}).format(d);}catch(_){return "—";}};
  let rows=[];
  if((currentRole==="admin"||currentRole==="manager")&&auditState.items.length){
    rows=auditState.items.filter(x=>x.action!=="CONNEXION"&&x.action!=="DÉCONNEXION").slice(0,5).map(x=>({t:fmt(x.createdAt||x.clientAt),txt:(x.details||x.action)+" – "+(x.entityId||x.entity)}));
  }
  if(!rows.length){
    const all=[...(crudState.breakdowns?.items||[]).map(x=>({d:x,txt:"Panne "+x.ref+" – "+x.machine+" ("+x.statut+")"})),...(crudState.workorders?.items||[]).map(x=>({d:x,txt:"OT "+x.ref+" – "+x.machine+" ("+x.statut+")"}))];
    all.sort((a,b)=>(b.d.updatedAt?.toMillis?.()||0)-(a.d.updatedAt?.toMillis?.()||0));
    rows=all.slice(0,5).map(x=>({t:fmt(x.d.updatedAt||x.d.createdAt),txt:x.txt}));
  }
  return rows.map(r=>`<div class="activity-item"><div><b>${esc(r.t)}</b>${esc(r.txt)}</div></div>`).join("")||'<p class="empty">Aucune activité enregistrée.</p>';
}
// Alertes (cloche) : plans de maintenance en retard + pannes ouvertes critiques/hautes.
function alertsSummary(){
  const late=(maintenanceState.plans||[]).filter(p=>p.active!==false&&maintenanceDue(p).status==="En retard").length;
  const crit=(crudState.breakdowns?.items||[]).filter(b=>b.statut!=="Résolue"&&["Critique","Haute"].includes(b.priorite)).length;
  const low=(typeof mpState!=="undefined"?mpState.parts:[]).filter(p=>Number(p.stock||0)<=Number(p.minStock||0)).length;
  const docs=(crudState.vehicledocs?.items||[]).filter(d=>d.validity==="Expiré"||d.validity==="Expire bientôt").length;
  const ops=(typeof opAlerts==="function"?opAlerts().length:0);
  return {late,crit,low,docs,ops,total:late+crit+low+docs+ops};
}
function updateNotifBadge(){const el=document.getElementById("notif-count");if(!el)return;const a=alertsSummary();el.textContent=a.total>99?"99+":a.total;el.style.display=a.total?"":"none";}
let notifTimer=null;
function dashboard(){const s=parcStats();const dg=donutGradient([["#16a34a",s.ok],["#ff9800",s.mt],["#e32626",s.pn]],s.t);const cg=donutGradient([["#0875ed",s.cat.Foreuses],["#ff9800",s.cat.Pelles],["#8b5cf6",s.cat.Camions],["#4ac47a",s.cat.Dozers],["#a6afb9",s.cat.Autres]],s.t);return `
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
 ${interventionChartPanel()}
 <section class="panel category-panel"><h3>♧ Répartition par catégorie</h3><div class="chart-area category"><div class="donut" style="background:${cg};--cat:'${s.t}\\AMachine${s.t>1?"s":""}'"></div><div class="legend"><span><i style="background:#0875ed"></i>Foreuses　${pct(s.cat.Foreuses,s.t)} %</span><span><i style="background:#ff9800"></i>Pelles　${pct(s.cat.Pelles,s.t)} %</span><span><i style="background:#8b5cf6"></i>Camions　${pct(s.cat.Camions,s.t)} %</span><span><i style="background:#4ac47a"></i>Dozers　${pct(s.cat.Dozers,s.t)} %</span><span><i style="background:#a6afb9"></i>Autres　${pct(s.cat.Autres,s.t)} %</span></div></div></section>
</div>
<div class="lower">
 <section class="panel"><div class="panel-head"><h3>♧ État du parc</h3><button class="viewall" data-page="equipment">Voir tout →</button></div><div class="machine-grid">${parc.slice(0,4).map(e=>`<article class="machine"><img src="${e.photos&&e.photos[0]?e.photos[0].thumb:eqImage(e.designation)}" alt="${esc(e.designation)}" data-ph-open="eq" data-id="${esc(e.id)}" style="cursor:zoom-in"><div><strong>${esc(e.designation)}<br>${esc(e.code)}</strong><span class="tag ${EQ_TAG[e.etat]||""}">${esc(e.etat)}</span></div></article>`).join("")||`<p class="empty">${esc(parcError)||"Aucune machine enregistrée."}</p>`}</div></section>
 <section class="panel"><div class="panel-head"><h3>▦ Échéances de maintenance</h3><button class="viewall" data-page="maintenance">Voir tout →</button></div><div class="due-list">${maintenanceState.plans.filter(p=>p.active!==false).map(p=>({p,d:maintenanceDue(p)})).filter(x=>x.d.status!=="À jour").slice(0,5).map(({p,d})=>`<div class="due"><div class="due-date">${d.dueD?d.dueD.slice(8,10):"H"}<small>${d.dueD?d.dueD.slice(5,7):"H"}</small></div><div class="due-text">${esc(p.title)} – ${esc(p.machine)}${d.dueH!==null?" ("+d.dueH+" h)":""}</div><span class="due-pill ${d.status==="En retard"?"":"blue"}">${d.status}</span></div>`).join("")||"<p class=empty>Aucune échéance urgente enregistrée.</p>"}</div></section>
 <section class="panel activity-panel"><div class="panel-head"><h3>◷ Activités récentes</h3><button class="viewall" data-page="workorders">Voir tout →</button></div><div class="activity-list">${recentActivityHtml()}</div></section>
</div>`}
function render(page="dashboard"){if(currentRole&&!canPage(page))page="dashboard";if(page!==currentPage)content.dataset.ui="";currentPage=page;document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===page));if(page==="dashboard"){content.innerHTML=dashboard();return}if(page==="equipment"){renderEquipment();return}if(page==="maintenance"){renderMaintenance();return}if(page==="admin"){renderSettings();return}if(page==="audit"){renderAudit();return}if(page==="shift"){renderShift();return}if(page==="operations"){renderOperations();return}if(page==="haulage"){renderHaulage();return}if(page==="inspections"){renderInspections();return}if(page==="tickets"){renderTickets();return}if(page==="billing"){renderBilling();return}if(page==="pilotage"){renderPilotage();return}if(page==="reports"){renderOperationalReports();return}if(page==="parts"){renderParts();return}if(CRUD[page]){renderCrud(page);return}content.innerHTML=dashboard();}
document.addEventListener("click",e=>{let nav=e.target.closest("[data-page]");if(nav){render(nav.dataset.page);document.getElementById("sidebar").classList.remove("open")}});
document.getElementById("hamburger").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("notifications").addEventListener("click",()=>{const a=alertsSummary();notify(a.total?`Alertes : ${a.late} plan(s) préventif(s) en retard · ${a.crit} panne(s) haute/critique ouverte(s) · ${a.low} pièce(s) sous le seuil · ${a.docs} document(s) véhicule expiré(s) ou à renouveler · ${a.ops} permis/visite(s) médicale(s) de conducteur à renouveler.`:"Aucune alerte en cours.");});
// Installation de l'application (PWA) sur les appareils compatibles.
let deferredInstallPrompt=window.__installEvt||null;
const installButtons=[document.getElementById("install-app-login"),document.getElementById("install-app-top")].filter(Boolean);
function isAppInstalled(){return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone===true;}
function setInstallButtonLabel(label){installButtons.forEach(b=>{b.innerHTML='<span>⬇</span> '+label;});}
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();deferredInstallPrompt=event;setInstallButtonLabel("Installer l’application");});
window.addEventListener("appinstalled",()=>{deferredInstallPrompt=null;setInstallButtonLabel("Application installée");notify("ACTI-FORAGE GMAO PRO est installée sur cet appareil.");});
async function installActiApp(){
 if(isAppInstalled()){notify("ACTI-FORAGE GMAO PRO est déjà installée.");return;}
 if(location.protocol==="file:"){notify("Ouvrez l’application depuis son adresse web (https://…), pas depuis le fichier sur l’ordinateur : l’installation n’y est pas possible.");return;}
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
else if(deferredInstallPrompt)setInstallButtonLabel("Installer l’application");

// Authentification Cloud : l'application reste masquée tant que l'utilisateur n'est pas connecté.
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
 watchOwnProfile(user.uid);
 appendAudit("CONNEXION","Authentification",user.uid,null,{email:user.email,role},"Ouverture de session");
 document.querySelectorAll(".nav").forEach(b=>b.hidden=!canPage(b.dataset.page));
 loginMessage.textContent="";
 loginScreen.hidden=true;application.hidden=false;
 const profile=document.querySelector(".profile");
 if(profile){profile.innerHTML='◉ <span><b></b><small></small></span>';profile.querySelector("b").textContent=(profileData&&profileData.displayName)||user.displayName||user.email||"Utilisateur";profile.querySelector("small").textContent=ROLES[role]+" · Se déconnecter";}
 startParc();startCruds();startSettings();startAudit();maintenanceStart();startShiftReports();startOperations();startHaulage();startInspections();startPilotage();startTickets(user,profileData);startBilling();
 if(role==="admin"&&profileData&&(!profileData.email||!profileData.displayName)){ // le premier admin créé à la main complète son profil
  window.ACTI_FIREBASE.db.collection("users").doc(user.uid).update({email:profileData.email||user.email||"",displayName:profileData.displayName||user.displayName||"Administrateur"}).catch(()=>{});
 }
 render();
 updateNotifBadge();clearInterval(notifTimer);notifTimer=setInterval(updateNotifBadge,5000);
}
function showLogin(){clearInterval(notifTimer);stopOwnProfile();stopParc();stopSettings();stopCruds();stopAudit();maintenanceStop();stopShiftReports();stopOperations();stopHaulage();stopInspections();stopPilotage();stopTickets();stopBilling();currentRole=null;document.querySelectorAll(".nav").forEach(b=>b.hidden=false);application.hidden=true;loginScreen.hidden=false;content.innerHTML="";document.getElementById("sidebar").classList.remove("open");document.getElementById("login-password").value="";}
document.querySelector(".profile").addEventListener("click",async()=>{if(!window.ACTI_FIREBASE||!window.ACTI_FIREBASE.auth.currentUser)return;if(!confirm("Se déconnecter de GMAO PRO ?"))return;try{await appendAudit("DÉCONNEXION","Authentification",window.ACTI_FIREBASE.auth.currentUser.uid,null,null,"Fermeture de session");await window.ACTI_FIREBASE.auth.signOut();loginFeedback("Vous avez été déconnecté.","success");}catch(err){notify("Déconnexion impossible : "+firebaseErrorMessage(err));}});
document.getElementById("toggle-password").addEventListener("click",()=>{const field=document.getElementById("login-password");const show=field.type==="password";field.type=show?"text":"password";document.getElementById("toggle-password").setAttribute("aria-label",show?"Masquer le mot de passe":"Afficher le mot de passe");});
document.getElementById("forgot-password").addEventListener("click",async()=>{const email=document.getElementById("login-email").value.trim();if(!email){loginFeedback("Saisissez votre adresse e-mail pour recevoir le lien de réinitialisation.","error");return;}try{if(!window.ACTI_FIREBASE)throw new Error("Le Cloud n'est pas disponible. Vérifiez la connexion Internet et la configuration.");await window.ACTI_FIREBASE.auth.sendPasswordResetEmail(email);loginFeedback("Un lien de réinitialisation a été envoyé si ce compte existe.","success");}catch(err){loginFeedback(firebaseErrorMessage(err),"error");}});
function firebaseErrorMessage(err){const map={"auth/invalid-email":"Adresse e-mail invalide.","auth/user-not-found":"Aucun compte ne correspond à cette adresse.","auth/wrong-password":"Mot de passe incorrect.","auth/invalid-credential":"Identifiants incorrects.","auth/too-many-requests":"Trop de tentatives. Réessayez plus tard.","auth/network-request-failed":"Erreur réseau. Vérifiez votre connexion Internet.","auth/user-disabled":"Ce compte a été désactivé."};return map[err.code]||err.message||"Connexion impossible. Vérifiez vos identifiants.";}
loginForm.addEventListener("submit",async e=>{e.preventDefault();const email=document.getElementById("login-email").value.trim();const password=document.getElementById("login-password").value;if(!window.ACTI_FIREBASE){loginFeedback("Cloud indisponible. Vérifiez le SDK, la connexion et la configuration.","error");return;}loginButton.disabled=true;loginButton.textContent="Connexion en cours…";try{const persistence=document.getElementById("remember-me").checked?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION;await window.ACTI_FIREBASE.auth.setPersistence(persistence);await window.ACTI_FIREBASE.auth.signInWithEmailAndPassword(email,password);document.getElementById("login-password").value="";}catch(err){loginFeedback(firebaseErrorMessage(err),"error");}finally{loginButton.disabled=false;loginButton.innerHTML="<span>↪</span> Se connecter";}});
document.addEventListener("acti-firebase-status",e=>{if(e.detail.state==="error"&&!window.ACTI_FIREBASE)loginFeedback("Service de connexion indisponible. Réessayez lorsque le Cloud sera accessible.","error");});
if(window.ACTI_FIREBASE){window.ACTI_FIREBASE.auth.onAuthStateChanged(user=>{if(user)showApplication(user);else showLogin();});}else{showLogin();loginFeedback("Service de connexion indisponible. Vérifiez votre connexion Internet puis rechargez la page.","error");}
if("serviceWorker"in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});

// ===== V2.3.1 =====
// Surveillance du profil connecté : désactivation ou changement de rôle pris en compte immédiatement.
let ownProfileUnsub=null;
function stopOwnProfile(){if(ownProfileUnsub){ownProfileUnsub();ownProfileUnsub=null;}}
function watchOwnProfile(uid){
  stopOwnProfile();
  ownProfileUnsub=window.ACTI_FIREBASE.db.collection("users").doc(uid).onSnapshot(snap=>{
    if(!currentRole)return;
    const p=snap.exists?snap.data():null;
    if(!p||p.active===false||!ROLES[p.role]){window.ACTI_FIREBASE.auth.signOut().catch(()=>{});loginFeedback("Votre accès a été retiré ou désactivé. Contactez l'administrateur ACTI-FORAGE.","error");return;}
    if(p.role!==currentRole){notify("Votre rôle est passé à « "+ROLES[p.role]+" ». Rechargement…");setTimeout(()=>location.reload(),1500);}
  },()=>{});
}
// Annulation d'un enregistrement des journaux append-only (production, cycles, arrêts) : motif obligatoire, valeurs d'origine conservées.
function voidRecord(collection,id,label){
  if(!(currentRole==="admin"||currentRole==="manager"))return;
  const m=document.createElement("div");m.className="modal-back";m.id="void-modal";
  m.innerHTML=`<form class="modal" novalidate><h3>Annuler l'enregistrement</h3><p>${esc(label)}</p><p class="install-diag">L'enregistrement reste visible (barré) mais n'est plus compté dans les totaux. L'action est tracée dans le journal d'audit.</p><div class="form-grid"><label class="wide">Motif de l'annulation *<textarea name="reason" rows="3" maxlength="300"></textarea></label></div><p class="form-error" role="alert"></p><div class="modal-actions"><button type="button" class="action ghost" data-void-cancel>Retour</button><button type="submit" class="action">Annuler l'enregistrement</button></div></form>`;
  document.body.appendChild(m);
  const form=m.querySelector("form"),err=m.querySelector(".form-error");
  m.addEventListener("click",e=>{if(e.target===m||e.target.closest("[data-void-cancel]"))m.remove();});
  form.addEventListener("submit",async e=>{
    e.preventDefault();const reason=String(form.elements.reason.value||"").trim();
    if(reason.length<3){err.textContent="Indiquez un motif (3 caractères minimum).";return;}
    const btn=form.querySelector('[type="submit"]');btn.disabled=true;
    try{
      const u=window.ACTI_FIREBASE.auth.currentUser;
      await window.ACTI_FIREBASE.db.collection(collection).doc(id).update({voided:true,voidedBy:u.email||"",voidedAt:firebase.firestore.FieldValue.serverTimestamp(),voidReason:reason});
      appendAudit("MODIFICATION","Annulation d'enregistrement",id,null,{collection,reason},"Enregistrement annulé : "+label);
      m.remove();notify("Enregistrement annulé.");
    }catch(ex){console.error(ex);err.textContent=ex.code==="permission-denied"?"Action refusée : droits insuffisants ou enregistrement déjà annulé.":"Annulation impossible : "+(ex.message||ex.code);btn.disabled=false;}
  });
  form.elements.reason.focus();
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-void]");if(b)voidRecord(b.dataset.void,b.dataset.id,b.dataset.label||b.dataset.id);});
// Conservation des saisies : les mises à jour temps réel ne doivent jamais effacer un formulaire en cours de remplissage.
function uiKey(el){const f=el.closest("form");return (f&&f.id?f.id+"::":"")+(el.name||el.id||"");}
function captureUi(){
  const st={fields:{},focus:null};
  content.querySelectorAll("input,select,textarea").forEach(el=>{
    const k=uiKey(el);if(!k||/-range$/.test(el.id||""))return;
    if(!el.closest("form")&&!el.id)return;
    st.fields[k]=el.type==="checkbox"?el.checked:el.value;
  });
  const a=document.activeElement;
  if(a&&content.contains(a)){let s=null,e=null;try{s=a.selectionStart;e=a.selectionEnd;}catch(_){}st.focus={key:uiKey(a),s,e};}
  return st;
}
function restoreUi(st){
  content.querySelectorAll("input,select,textarea").forEach(el=>{
    const k=uiKey(el);if(!(k in st.fields))return;
    const v=st.fields[k];
    if(el.type==="checkbox"){el.checked=!!v;return;}
    if(el.tagName==="SELECT"&&![...el.options].some(o=>o.value===v||o.text===v))return;
    if(el.value!==v)el.value=v;
  });
  ["haul-search","search"].forEach(id=>{const el=document.getElementById(id);if(el&&(currentPage==="haulage"||currentPage==="equipment"))el.dispatchEvent(new Event("input"));});
  if(st.focus){const el=[...content.querySelectorAll("input,select,textarea")].find(x=>uiKey(x)===st.focus.key);if(el){el.focus({preventScroll:true});try{if(st.focus.s!=null)el.setSelectionRange(st.focus.s,st.focus.e);}catch(_){}}}
}
["renderShift","renderOperations","renderHaulage","renderPilotage","renderEquipment"].forEach(n=>{
  const orig=window[n];if(typeof orig!=="function")return;
  window[n]=function(){const keep=content.dataset.ui===n?captureUi():null;const y=window.scrollY;const r=orig.apply(this,arguments);if(keep)restoreUi(keep);content.dataset.ui=n;if(keep)window.scrollTo(0,y);return r;};
});
