// Paramètres du système : gestion des utilisateurs (réservée à l'administrateur).
// Seul le premier administrateur est créé à la main dans Firestore ; tous les autres comptes se créent ici.
const settingsState={users:[],unsub:null,error:""};
const ROLE_LIST=["admin","manager","technician"];
const ROLE_DESC={admin:"Accès complet, gestion des utilisateurs et suppressions",manager:"Parc, ordres de travail, pannes — sans paramètres du système",technician:"Consultation du parc, pannes, statut des ordres de travail"};

function startSettings(){
  stopSettings();
  if(currentRole!=="admin")return;
  settingsState.unsub=window.ACTI_FIREBASE.db.collection("users").onSnapshot(snap=>{
    settingsState.users=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(a.email||a.displayName||a.id).localeCompare(String(b.email||b.displayName||b.id)));
    settingsState.error="";if(currentPage==="admin")render("admin");
  },err=>{
    console.error("Firestore users:",err);
    settingsState.error=err.code==="permission-denied"?"Accès refusé par les règles Firestore. Déployez firestore.rules à jour.":"Lecture impossible : "+(err.message||err.code);
    if(currentPage==="admin")render("admin");
  });
}
function stopSettings(){if(settingsState.unsub){settingsState.unsub();settingsState.unsub=null;}settingsState.users=[];settingsState.error="";}

function renderSettings(){
  const me=(window.ACTI_FIREBASE.auth.currentUser||{}).uid;
  const rows=settingsState.users.map(u=>{
    const self=u.id===me,off=u.active===false;
    return `<tr><td><b>${esc(u.displayName||"—")}</b>${self?' <small>(vous)</small>':""}</td><td>${esc(u.email||"(non renseigné)")}</td>
    <td>${self?`<span class="tag good">${esc(ROLES[u.role]||u.role)}</span>`:`<select class="mini" data-user-role="${esc(u.id)}" aria-label="Rôle">${ROLE_LIST.map(r=>`<option value="${r}"${r===u.role?" selected":""}>${esc(ROLES[r])}</option>`).join("")}${ROLE_LIST.includes(u.role)?"":`<option selected>${esc(u.role)}</option>`}</select>`}</td>
    <td><span class="tag ${off?"bad":"good"}">${off?"Désactivé":"Actif"}</span></td>
    <td class="row-actions">${u.email?`<button type="button" class="mini" data-user-reset="${esc(u.id)}">Réinit. mot de passe</button>`:""}${self?"":`<button type="button" class="mini ${off?"":"danger"}" data-user-toggle="${esc(u.id)}">${off?"Réactiver":"Désactiver"}</button>`}</td></tr>`;
  }).join("");
  const body=settingsState.error?`<tr><td class="empty" colspan="5">${esc(settingsState.error)}</td></tr>`:rows||`<tr><td class="empty" colspan="5">Aucun utilisateur.</td></tr>`;
  content.innerHTML=`<div class="panel-head"><div><h2>Paramètres du système</h2><small>Utilisateurs, rôles et accès à GMAO PRO.</small></div></div>
  <div class="toolbar"><input class="search" id="search" placeholder="Rechercher un utilisateur…"><button class="action" type="button" data-user-add>+ Nouvel utilisateur</button></div>
  <div class="table-wrap"><table id="table"><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Statut</th><th>Actions</th></tr></thead><tbody>${body}</tbody></table></div>
  <div class="panel" style="margin-top:16px"><h3>Rôles et droits</h3><table><tbody>${ROLE_LIST.map(r=>`<tr><td><b>${esc(ROLES[r])}</b></td><td>${esc(ROLE_DESC[r])}</td></tr>`).join("")}</tbody></table>
  <p class="install-diag">Version ${esc(APP_VERSION)} · Projet Firebase : ${esc((window.ACTI_FIREBASE_CONFIG||{}).projectId||"?")}. Un compte désactivé ne peut plus ouvrir l'application. Un mot de passe oublié se réinitialise par e-mail.</p></div>`;
  document.getElementById("search").addEventListener("input",e=>document.querySelectorAll("#table tbody tr").forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(e.target.value.toLowerCase())));
}

async function createAccount({email,password,displayName,role}){
  const cfg=window.ACTI_FIREBASE_CONFIG;let sec;
  try{sec=firebase.app("acti-secondary");}catch(_){sec=firebase.initializeApp(cfg,"acti-secondary");}
  const sauth=sec.auth();
  try{await sauth.setPersistence(firebase.auth.Auth.Persistence.NONE);}catch(_){}
  const cred=await sauth.createUserWithEmailAndPassword(email,password); // session secondaire : l'admin reste connecté
  const uid=cred.user.uid;
  try{
    await window.ACTI_FIREBASE.db.collection("users").doc(uid).set({email,displayName,role,active:true,
      createdAt:firebase.firestore.FieldValue.serverTimestamp(),createdBy:(window.ACTI_FIREBASE.auth.currentUser||{}).email||""});
  }catch(e){await cred.user.delete().catch(()=>{});await sauth.signOut().catch(()=>{});throw e;}
  await sauth.signOut().catch(()=>{});
  if(typeof tkDirSet==="function")tkDirSet(uid,{displayName,email,role,active:true});
   await appendAudit("CRÉATION","Utilisateurs",uid,null,{email,displayName,role,active:true},"Création de compte utilisateur");
  return uid;
}

function authErrorText(e){
  const m={"auth/email-already-in-use":"Cette adresse e-mail a déjà un compte.","auth/invalid-email":"Adresse e-mail invalide.","auth/weak-password":"Mot de passe trop faible (8 caractères minimum).","auth/operation-not-allowed":"La connexion e-mail/mot de passe n'est pas activée dans Firebase Authentication.","auth/network-request-failed":"Réseau indisponible.","permission-denied":"Action refusée par les règles Firestore."};
  return m[e.code]||("Erreur : "+(e.message||e.code));
}

function openUserForm(){
  const m=document.createElement("div");m.className="modal-back";m.id="eq-modal";
  m.innerHTML=`<form class="modal" novalidate><h3>Nouvel utilisateur</h3><div class="form-grid">
  <label class="wide">Nom complet *<input name="displayName" maxlength="80" autocomplete="off"></label>
  <label class="wide">Adresse e-mail *<input name="email" type="email" autocomplete="off"></label>
  <label>Mot de passe initial * (8 caractères min.)<input name="password" type="text" autocomplete="off"></label><label>&nbsp;<button type="button" class="action ghost" data-gen-pass>Générer un mot de passe</button></label>
  <label>Rôle *<select name="role">${ROLE_LIST.map(r=>`<option value="${r}"${r==="technician"?" selected":""}>${esc(ROLES[r])}</option>`).join("")}</select></label></div>
  <p class="install-diag">Communiquez le mot de passe à l'utilisateur ; il pourra le changer avec « Mot de passe oublié ».</p>
  <p class="form-error" id="eq-error" role="alert"></p>
  <div class="modal-actions"><button type="button" class="action ghost" data-eq-cancel>Annuler</button><button type="submit" class="action">Créer le compte</button></div></form>`;
  document.body.appendChild(m);
  const form=m.querySelector("form"),err=m.querySelector("#eq-error");
  m.addEventListener("click",ev=>{if(ev.target===m||ev.target.closest("[data-eq-cancel]"))m.remove();});
  form.addEventListener("submit",async ev=>{
    ev.preventDefault();
    const v=Object.fromEntries(new FormData(form).entries());
    v.displayName=(v.displayName||"").trim();v.email=(v.email||"").trim().toLowerCase();
    if(!v.displayName){err.textContent="Le nom est obligatoire.";return;}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)){err.textContent="Adresse e-mail invalide.";return;}
    if((v.password||"").length<8){err.textContent="Mot de passe : 8 caractères minimum.";return;}
    if(!ROLE_LIST.includes(v.role)){err.textContent="Rôle invalide.";return;}
    const btn=form.querySelector('[type="submit"]');btn.disabled=true;err.textContent="";
    try{await createAccount(v);m.remove();notify("Compte créé : "+v.email);}
    catch(ex){console.error(ex);err.textContent=authErrorText(ex);btn.disabled=false;}
  });
  m.addEventListener('click',ev=>{if(ev.target.closest('[data-gen-pass]')){const a='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789',r=crypto.getRandomValues(new Uint32Array(12));form.elements.password.value=[...r].map(x=>a[x%a.length]).join('');}});
  form.elements.displayName.focus();
}

async function updateUser(id,data,okMsg){
  try{const old=settingsState.users.find(u=>u.id===id)||null;await window.ACTI_FIREBASE.db.collection("users").doc(id).update(data);if(typeof tkDirSet==="function"&&old)tkDirSet(id,{displayName:old.displayName||old.email,email:old.email,role:data.role||old.role,active:data.active!==undefined?data.active:old.active!==false});await appendAudit("MODIFICATION","Utilisateurs",id,old,data,okMsg);notify(okMsg);}
  catch(ex){console.error(ex);notify(authErrorText(ex));render("admin");}
}

document.addEventListener("click",async ev=>{
  if(currentRole!=="admin")return;
  let b;
  if(ev.target.closest("[data-user-add]"))openUserForm();
  else if(b=ev.target.closest("[data-user-toggle]")){
    const u=settingsState.users.find(x=>x.id===b.dataset.userToggle);if(!u)return;const off=u.active===false;
    if(confirm((off?"Réactiver":"Désactiver")+" le compte "+(u.email||u.displayName||u.id)+" ?"))updateUser(u.id,{active:off},off?"Compte réactivé.":"Compte désactivé.");
  }else if(b=ev.target.closest("[data-user-reset]")){
    const u=settingsState.users.find(x=>x.id===b.dataset.userReset);if(!u||!u.email)return;
    if(!confirm("Envoyer un e-mail de réinitialisation à "+u.email+" ?"))return;
    try{await window.ACTI_FIREBASE.auth.sendPasswordResetEmail(u.email);notify("E-mail de réinitialisation envoyé.");}catch(ex){notify(authErrorText(ex));}
  }
});
document.addEventListener("change",ev=>{
  const sel=ev.target.closest("[data-user-role]");if(!sel||currentRole!=="admin")return;
  const u=settingsState.users.find(x=>x.id===sel.dataset.userRole);if(!u||!ROLE_LIST.includes(sel.value))return;
  if(!confirm("Donner le rôle « "+ROLES[sel.value]+" » à "+(u.email||u.displayName||u.id)+" ?")){sel.value=u.role;return;}
  updateUser(u.id,{role:sel.value},"Rôle modifié.");
});
