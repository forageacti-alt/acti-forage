// ACTI-FORAGE GMAO PRO V2.5.0 — Tickets & messagerie (incident / panne, fil de discussion temps réel, photos, assignation, non-lus).
const TK_STATUS=["Ouvert","En cours","En attente","Résolu","Clos"];
const TK_KINDS=["Incident","Panne","Demande","Autre"];
const TK_PRIO=["Basse","Moyenne","Haute","Critique"];
const TK_TAG={"Ouvert":"bad","En cours":"warn","En attente":"warn","Résolu":"good","Clos":"","Basse":"good","Moyenne":"warn","Haute":"bad","Critique":"bad"};
const TK_MAX=300,TK_MSG_MAX=200,TK_PH_MSG=3,TK_PH_CHARS=220000,TK_THUMB_CHARS=40000;
const tkState={rows:[],reads:{},dir:[],msgs:[],error:"",filter:"open",q:"",openRef:null,photos:[],busy:false,
  uid:"",name:"",email:"",unsubT:null,unsubR:null,unsubD:null,unsubM:null,full:{}};
function tkDb(){return window.ACTI_FIREBASE?.db;}
function tkTs(){return firebase.firestore.FieldValue.serverTimestamp();}
function tkMillis(v){return v&&typeof v.toMillis==="function"?v.toMillis():(v?new Date(v).getTime():0);}
function tkIsManager(){return currentRole==="admin"||currentRole==="manager";}
function tkFmt(v){
  const ms=tkMillis(v);if(!ms)return "envoi…";
  const d=new Date(ms),n=new Date(),hm=d.toTimeString().slice(0,5);
  if(d.toDateString()===n.toDateString())return hm;
  return String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0")+" "+hm;
}
// Non lu = dernier message d'une autre personne, plus récent que mon dernier passage dans le fil.
function tkUnread(t){
  if(!t||t.lastMessageByUid===tkState.uid)return false;
  const last=tkMillis(t.lastMessageAt)||Date.now(),seen=tkMillis(tkState.reads[t.ref]?.lastReadAt);
  return last>seen;
}
function tkUnreadCount(){return tkState.rows.reduce((n,t)=>n+(tkUnread(t)?1:0),0);}
function tkUpdateBadge(){
  const el=document.getElementById("tk-badge");if(!el)return;
  const n=tkUnreadCount();el.textContent=n>99?"99+":String(n);el.hidden=!n;
}

// ---------- Démarrage / arrêt (appelés par app.js) ----------
function startTickets(user,profile){
  stopTickets();const db=tkDb();if(!db||!user)return;
  tkState.uid=user.uid;tkState.email=user.email||"";
  tkState.name=(profile&&profile.displayName)||user.displayName||user.email||"Utilisateur";
  tkState.unsubT=db.collection("tickets").orderBy("lastMessageAt","desc").limit(TK_MAX).onSnapshot(s=>{
    tkState.rows=s.docs.map(d=>({id:d.id,...d.data()}));tkState.error="";tkOnData();
  },e=>{console.error("tickets",e);tkState.error=e.code==="permission-denied"?"Accès refusé : déployez les règles Firestore V2.5.0.":e.message||"Lecture des tickets impossible.";tkOnData();});
  tkState.unsubR=db.collection("ticketReads").where("uid","==",user.uid).onSnapshot(s=>{
    const m={};s.docs.forEach(d=>{const x=d.data();m[x.ticketRef]=x;});tkState.reads=m;tkOnData();
  },e=>console.warn("ticketReads",e.code||e.message));
  tkState.unsubD=db.collection("staffDirectory").onSnapshot(s=>{
    tkState.dir=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.active!==false).sort((a,b)=>String(a.displayName||"").localeCompare(String(b.displayName||"")));
    if(currentPage==="tickets")tkDrawHead();
  },e=>console.warn("staffDirectory",e.code||e.message));
  // Mon entrée dans l'annuaire (lisible par le personnel : users/{uid} ne l'est pas) ; l'admin complète celles qui manquent.
  tkDirSet(user.uid,{displayName:tkState.name,email:tkState.email,role:currentRole,active:true});
  if(currentRole==="admin")db.collection("users").get().then(s=>{
    const b=db.batch();let n=0;
    s.docs.forEach(d=>{if(d.id===user.uid)return;const u=d.data();b.set(db.collection("staffDirectory").doc(d.id),{uid:d.id,displayName:u.displayName||u.email||"Utilisateur",email:u.email||"",role:u.role,active:u.active!==false,updatedAt:tkTs()},{merge:true});n++;});
    if(n)return b.commit();
  }).catch(e=>console.warn("annuaire",e.code||e.message));
}
function stopTickets(){
  ["unsubT","unsubR","unsubD","unsubM"].forEach(k=>{if(tkState[k]){tkState[k]();tkState[k]=null;}});
  Object.assign(tkState,{rows:[],reads:{},dir:[],msgs:[],error:"",filter:"open",q:"",openRef:null,photos:[],busy:false,full:{}});
  tkUpdateBadge();
}
// Appelé aussi par Paramètres (création / modification d'un compte) pour garder l'annuaire à jour.
function tkDirSet(uid,d){
  const db=tkDb();if(!db||!uid)return Promise.resolve();
  const doc={uid,displayName:String(d.displayName||"Utilisateur").slice(0,100),email:String(d.email||"").slice(0,120),role:d.role,active:d.active!==false,updatedAt:tkTs()};
  return db.collection("staffDirectory").doc(uid).set(doc,{merge:true}).catch(e=>console.warn("annuaire",e.code||e.message));
}
function tkOnData(){
  tkUpdateBadge();
  if(currentPage!=="tickets")return;
  tkDrawList();tkDrawHead();
}

// ---------- Photos : miniature (dans le message) + image complète (document séparé, chargée au toucher) ----------
async function tkLoadBitmap(file){
  try{return await createImageBitmap(file,{imageOrientation:"from-image"});}
  catch(_){return await new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(file);im.onload=()=>{URL.revokeObjectURL(u);ok(im);};im.onerror=()=>ko(new Error("Image illisible"));im.src=u;});}
}
function tkEncode(bmp,side,q){
  const W=bmp.width||bmp.naturalWidth,H=bmp.height||bmp.naturalHeight,k=Math.min(1,side/Math.max(W,H));
  const w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,w,h);g.drawImage(bmp,0,0,w,h);
  return {data:c.toDataURL("image/jpeg",q),w,h};
}
async function tkCompress(file){
  const bmp=await tkLoadBitmap(file);let side=1280,q=0.72,full=null;
  for(let i=0;i<8&&!full;i++){const r=tkEncode(bmp,side,q);if(r.data.length<=TK_PH_CHARS)full=r;else if(q>0.5)q-=0.08;else side=Math.round(side*0.8);}
  if(!full)throw new Error("Photo trop lourde");
  let thumb=null;q=0.6;side=320;
  for(let i=0;i<5&&!thumb;i++){const r=tkEncode(bmp,side,q);if(r.data.length<=TK_THUMB_CHARS)thumb=r.data;else{q-=0.1;side=Math.round(side*0.8);}}
  if(bmp.close)bmp.close();
  return {data:full.data,w:full.w,h:full.h,thumb:thumb||full.data.slice(0,0)};
}
async function tkAddPhotos(files){
  for(const f of files){
    if(tkState.photos.length>=TK_PH_MSG){notify("Maximum "+TK_PH_MSG+" photos par message.");break;}
    if(!/^image\//.test(f.type||"image/jpeg")){notify("Fichier ignoré : ce n'est pas une image.");continue;}
    try{const p=await tkCompress(f);if(!p.thumb){notify("Photo trop lourde.");continue;}tkState.photos.push(p);}
    catch(ex){notify("Photo impossible : "+(ex.message||ex));}
  }
  tkDrawPhotos();
}
function tkDrawPhotos(){
  document.querySelectorAll("[data-tk-photos]").forEach(box=>{
    box.innerHTML=tkState.photos.map((p,i)=>`<span class="tk-th"><img src="${p.thumb}" alt="Photo ${i+1}"><button type="button" data-tk-rmphoto="${i}" aria-label="Retirer la photo">×</button></span>`).join("");
  });
}
async function tkShowFull(id){
  const m=document.createElement("div");m.className="modal-back";m.innerHTML='<div class="tk-full"><p class="empty">Chargement…</p></div>';
  m.addEventListener("click",()=>m.remove());document.body.appendChild(m);
  try{
    let d=tkState.full[id];
    if(!d){const s=await tkDb().collection("ticketPhotos").doc(id).get();if(!s.exists)throw new Error("Photo introuvable");d=s.data().data;tkState.full[id]=d;}
    m.querySelector(".tk-full").innerHTML=`<img src="${d}" alt="Photo du ticket"><small>Toucher pour fermer</small>`;
  }catch(ex){m.querySelector(".tk-full").innerHTML='<p class="form-error">'+esc(ex.message||"Photo indisponible hors-ligne")+"</p>";}
}

// ---------- Page ----------
function renderTickets(){
  const can=["admin","manager","technician"].includes(currentRole);
  content.innerHTML=`<div class="panel-head"><div><h2>Tickets &amp; messagerie</h2><small>Signalez un incident ou une panne, discutez en direct avec l'équipe, joignez des photos et suivez la prise en charge.</small></div>${can?'<button class="action" type="button" data-tk-new>+ Nouveau ticket</button>':""}</div>
  <div class="toolbar tk-toolbar"><div class="tk-chips" id="tk-chips"></div><input class="search" id="tk-q" type="search" placeholder="Rechercher (n°, titre, machine, personne)" value="${esc(tkState.q)}"></div>
  <p class="form-error" id="tk-error" role="alert"></p>
  <div class="tk-layout${tkState.openRef?" tk-open":""}"><section class="panel tk-listbox"><div id="tk-list"></div></section><section class="panel tk-thread" id="tk-thread"></section></div>`;
  document.getElementById("tk-q").addEventListener("input",e=>{tkState.q=e.target.value;tkDrawList();});
  tkDrawList();
  if(tkState.openRef)tkOpen(tkState.openRef,true);else tkDrawThreadEmpty();
}
function tkVisible(){
  const q=tkState.q.trim().toLowerCase(),me=tkState.uid;
  return tkState.rows.filter(t=>{
    if(tkState.filter==="open"&&["Résolu","Clos"].includes(t.status))return false;
    if(tkState.filter==="mine"&&t.assigneeUid!==me&&t.createdByUid!==me)return false;
    if(tkState.filter==="unread"&&!tkUnread(t))return false;
    if(q&&![t.ref,t.titre,t.machine,t.assigneeName,t.createdByName,t.kind].some(x=>String(x||"").toLowerCase().includes(q)))return false;
    return true;
  });
}
function tkDrawList(){
  const chips=document.getElementById("tk-chips"),box=document.getElementById("tk-list");if(!chips||!box)return;
  const F=[["open","Ouverts"],["mine","Mes tickets"],["unread","Non lus"],["all","Tous"]],un=tkUnreadCount();
  chips.innerHTML=F.map(([k,l])=>`<button type="button" class="mini tk-chip${tkState.filter===k?" on":""}" data-tk-filter="${k}">${l}${k==="unread"&&un?` <b class="tk-dot">${un}</b>`:""}</button>`).join("");
  const err=document.getElementById("tk-error");if(err)err.textContent=tkState.error;
  const rows=tkVisible();
  box.innerHTML=rows.length?rows.map(t=>{
    const u=tkUnread(t);
    return `<button type="button" class="tk-item${u?" unread":""}${t.ref===tkState.openRef?" active":""}" data-tk-open="${esc(t.ref)}">
    <span class="tk-item-top"><b>${esc(t.ref)}</b><span class="tag ${TK_TAG[t.priorite]||""}">${esc(t.priorite||"")}</span><span class="tag ${TK_TAG[t.status]||""}">${esc(t.status||"")}</span><time>${esc(tkFmt(t.lastMessageAt))}</time></span>
    <span class="tk-item-title">${u?'<i class="tk-unread-dot" aria-label="Non lu"></i>':""}${esc(t.titre||"")}</span>
    <small>${esc(t.machine||"Sans machine")} · ${t.assigneeName?"→ "+esc(t.assigneeName):"Non assigné"}</small>
    <small class="tk-prev">${esc(t.lastMessageByName||"")}${t.lastMessagePreview?" : "+esc(t.lastMessagePreview):""}</small></button>`;
  }).join(""):`<p class="empty">${tkState.error?"":"Aucun ticket dans cette vue."}</p>`;
}

// ---------- Fil de discussion ----------
function tkDrawThreadEmpty(){const th=document.getElementById("tk-thread");if(th)th.innerHTML='<p class="empty tk-hint">Sélectionnez un ticket pour afficher la discussion.</p>';}
function tkOpen(ref,keepLayout){
  const th=document.getElementById("tk-thread");if(!th)return;
  if(tkState.unsubM){tkState.unsubM();tkState.unsubM=null;}
  tkState.openRef=ref;tkState.msgs=[];tkState.photos=[];
  document.querySelector(".tk-layout")?.classList.add("tk-open");
  th.innerHTML=`<div id="tk-head"></div><div class="tk-msgs" id="tk-msgs" aria-live="polite"></div><div id="tk-composer"></div>`;
  tkDrawHead();tkDrawComposer();tkDrawList();
  tkState.unsubM=tkDb().collection("tickets").doc(ref).collection("messages").orderBy("createdAt","asc").limit(TK_MSG_MAX).onSnapshot(s=>{
    tkState.msgs=s.docs.map(d=>({id:d.id,...d.data()}));tkDrawMsgs();tkMarkRead();
  },e=>{console.error("messages",e);const b=document.getElementById("tk-msgs");if(b)b.innerHTML='<p class="form-error">'+esc(e.code==="permission-denied"?"Accès refusé : règles Firestore V2.5.0 à déployer.":(e.message||"Lecture impossible"))+"</p>";});
}
function tkClose(){
  if(tkState.unsubM){tkState.unsubM();tkState.unsubM=null;}
  tkState.openRef=null;tkState.msgs=[];tkState.photos=[];
  document.querySelector(".tk-layout")?.classList.remove("tk-open");
  tkDrawThreadEmpty();tkDrawList();
}
function tkMarkRead(){
  const t=tkState.rows.find(x=>x.ref===tkState.openRef);
  if(!t||!tkUnread(t)||document.hidden)return;
  const ref=t.ref;tkState.reads[ref]={uid:tkState.uid,ticketRef:ref,lastReadAt:new Date()}; // effet immédiat ; le serveur confirme ensuite
  tkUpdateBadge();tkDrawList();
  tkDb().collection("ticketReads").doc(tkState.uid+"_"+ref).set({uid:tkState.uid,ticketRef:ref,lastReadAt:tkTs()}).catch(e=>console.warn("lecture",e.code||e.message));
}
function tkDirOptions(current){
  const list=[...tkState.dir];
  if(current&&!list.some(d=>d.id===current.uid))list.push({id:current.uid,displayName:current.name});
  return list.map(d=>`<option value="${esc(d.id)}"${current&&d.id===current.uid?" selected":""}>${esc(d.displayName||d.email||d.id)}${d.role?" · "+esc(ROLES[d.role]||d.role):""}</option>`).join("");
}
function tkCanFlow(t){return tkIsManager()||t.assigneeUid===tkState.uid||t.createdByUid===tkState.uid;}
function tkDrawHead(){
  const box=document.getElementById("tk-head");if(!box)return;
  const t=tkState.rows.find(x=>x.ref===tkState.openRef);
  if(!t){box.innerHTML='<p class="empty">Ticket introuvable ou en cours de chargement…</p>';return;}
  const flow=tkCanFlow(t),closed=t.status==="Clos",mgr=tkIsManager();
  const stOpts=TK_STATUS.filter(s=>mgr||s!=="Clos").map(s=>`<option${s===t.status?" selected":""}>${s}</option>`).join("");
  const prOpts=TK_PRIO.map(s=>`<option${s===t.priorite?" selected":""}>${s}</option>`).join("");
  const asg=t.assigneeUid?{uid:t.assigneeUid,name:t.assigneeName||"?"}:null;
  const comp=document.getElementById("tk-composer");
  if(comp&&(comp.dataset.closed==="1")!==(t.status==="Clos"))tkDrawComposer();
  box.innerHTML=`<div class="tk-head-top"><button type="button" class="mini tk-back" data-tk-back>← Liste</button><div><h3>${esc(t.ref)} · ${esc(t.titre)}</h3>
   <small>${esc(t.kind||"")} · ${esc(t.machine||"Sans machine")} · ouvert par ${esc(t.createdByName||t.createdBy||"?")} le ${esc(tkFmt(t.createdAt))}</small></div></div>
   <div class="tk-controls">
    <label>Statut<select data-tk-status ${flow&&!(closed&&!mgr)?"":"disabled"}>${stOpts}</select></label>
    <label>Priorité<select data-tk-prio ${flow&&!closed?"":"disabled"}>${prOpts}</select></label>
    <label>Assigné à<select data-tk-assign ${flow&&!closed?"":"disabled"}><option value="">— Non assigné —</option>${tkDirOptions(asg)}</select></label>
   </div>
   <div class="tk-actions">${!t.assigneeUid&&!closed?'<button type="button" class="action" data-tk-take>Prendre en charge</button>':""}
    ${t.breakdownRef?`<span class="tag good">Panne liée ${esc(t.breakdownRef)}</span>`:(!closed&&flow&&t.machine?'<button type="button" class="action ghost" data-tk-breakdown>Déclarer comme panne</button>':"")}</div>
   ${t.description?`<p class="tk-desc">${esc(t.description)}</p>`:""}`;
}
function tkDrawMsgs(){
  const box=document.getElementById("tk-msgs");if(!box)return;
  const near=box.scrollHeight-box.scrollTop-box.clientHeight<120||!box.childElementCount;
  box.innerHTML=tkState.msgs.map(m=>{
    if(m.kind==="system")return `<div class="tk-sys">${esc(m.text||"")} <time>${esc(tkFmt(m.createdAt))}</time></div>`;
    const mine=m.authorUid===tkState.uid;
    const ph=(m.photos||[]).map(p=>`<button type="button" class="tk-photo" data-tk-full="${esc(p.id)}"><img src="${p.thumb}" alt="Photo"></button>`).join("");
    return `<div class="tk-msg${mine?" mine":""}"><div class="tk-bubble"><b>${mine?"Moi":esc(m.authorName||"?")}</b>${m.authorRole?` <small>${esc(ROLES[m.authorRole]||"")}</small>`:""}
     ${m.text?`<p>${esc(m.text)}</p>`:""}${ph?`<div class="tk-photos">${ph}</div>`:""}<time>${esc(tkFmt(m.createdAt))}${m.createdAt?"":" ⏳"}</time></div></div>`;
  }).join("")||'<p class="empty">Aucun message.</p>';
  if(near)box.scrollTop=box.scrollHeight;
}
function tkDrawComposer(){
  const box=document.getElementById("tk-composer");if(!box)return;
  const t=tkState.rows.find(x=>x.ref===tkState.openRef);
  box.dataset.closed=t&&t.status==="Clos"?"1":"0";
  if(t&&t.status==="Clos"){box.innerHTML='<p class="audit-note">Ticket clos : la discussion est fermée. Un responsable peut le rouvrir.</p>';return;}
  box.innerHTML=`<div class="tk-photos-prev" data-tk-photos></div><form class="tk-compose" data-tk-send novalidate>
   <label class="mini tk-cam" title="Ajouter une photo">📷<input type="file" accept="image/*" capture="environment" hidden data-tk-file><span class="sr-only">Photo</span></label>
   <label class="mini tk-cam" title="Choisir dans la galerie">🖼<input type="file" accept="image/*" multiple hidden data-tk-file></label>
   <textarea name="text" rows="1" maxlength="2000" placeholder="Écrire un message…" aria-label="Message"></textarea>
   <button class="action" type="submit">Envoyer</button></form>`;
  tkDrawPhotos();
}

// ---------- Envoi de message ----------
async function tkSend(form){
  if(tkState.busy)return;
  const t=tkState.rows.find(x=>x.ref===tkState.openRef);if(!t||t.status==="Clos")return;
  const text=form.elements.text.value.trim(),photos=tkState.photos.slice();
  if(!text&&!photos.length)return;
  tkState.busy=true;const db=tkDb(),ts=tkTs(),b=db.batch(),tref=db.collection("tickets").doc(t.ref);
  const mref=tref.collection("messages").doc(),prefs=tkPhotoRefs(db,photos);
  b.set(mref,{kind:"msg",text,photos:prefs.map((r,i)=>({id:r.id,thumb:photos[i].thumb})),authorUid:tkState.uid,authorName:tkState.name,authorRole:currentRole,createdAt:ts});
  prefs.forEach((r,i)=>b.set(r,tkPhotoDoc(t.ref,mref.id,photos[i],ts)));
  b.update(tref,{lastMessageAt:ts,lastMessageByUid:tkState.uid,lastMessageByName:tkState.name,lastMessagePreview:(text||"📷 Photo").slice(0,80),msgCount:firebase.firestore.FieldValue.increment(1),updatedAt:ts});
  try{
    form.elements.text.value="";tkState.photos=[];tkDrawPhotos();
    const r=await (navigator.onLine?saveOrQueue(b.commit()):(b.commit().catch(e=>notify("Message refusé par le serveur : "+(e.code||e.message))),"queued"));
    if(r!=="ok")notify(navigator.onLine?"Message en attente de confirmation du serveur.":"Hors-ligne : le message partira au retour du réseau.");
  }catch(ex){notify(ex.code==="permission-denied"?"Message refusé : ticket clos ou règles Firestore V2.5.0 non déployées.":"Envoi impossible : "+(ex.message||ex.code));}
  tkState.busy=false;
}
function tkPhotoRefs(db,photos){return photos.map(()=>db.collection("ticketPhotos").doc());}
function tkPhotoDoc(ticketRef,messageId,p,ts){return {ticketRef,messageId,mime:"image/jpeg",data:p.data,w:p.w,h:p.h,createdBy:tkState.email,createdByUid:tkState.uid,createdAt:ts};}

// ---------- Création d'un ticket ----------
function tkOpenNew(){
  tkState.photos=[];
  const m=document.createElement("div");m.className="modal-back";m.id="tk-modal";
  const machines=parc.map(e=>`<option value="${esc(e.code)}">${esc(e.code)} · ${esc(e.designation||"")}</option>`).join("");
  m.innerHTML=`<form class="modal" novalidate><h3>Nouveau ticket</h3><div class="form-grid">
   <label>Type *<select name="kind">${TK_KINDS.map(k=>`<option>${k}</option>`).join("")}</select></label>
   <label>Priorité *<select name="priorite">${TK_PRIO.map(k=>`<option${k==="Moyenne"?" selected":""}>${k}</option>`).join("")}</select></label>
   <label class="wide">Machine concernée<select name="machine"><option value="">— Aucune / général —</option>${machines}</select></label>
   <label class="wide">Titre *<input name="titre" maxlength="150" required placeholder="Ex. Fuite d'huile hydraulique sur le mât"></label>
   <label class="wide">Description<textarea name="description" rows="4" maxlength="1000" placeholder="Ce qui s'est passé, où, depuis quand…"></textarea></label>
   <label class="wide">Assigner à<select name="assignee"><option value="">— Non assigné —</option>${tkDirOptions(null)}</select></label>
   <div class="wide"><div class="tk-photos-prev" data-tk-photos></div><label class="mini tk-cam">📷 Prendre une photo<input type="file" accept="image/*" capture="environment" hidden data-tk-file></label><label class="mini tk-cam">🖼 Galerie<input type="file" accept="image/*" multiple hidden data-tk-file></label></div>
  </div><p class="form-error" role="alert"></p><div class="modal-actions"><button type="button" class="action ghost" data-tk-cancel>Annuler</button><button type="submit" class="action">Créer le ticket</button></div></form>`;
  document.body.appendChild(m);
  tkDrawPhotos();m.querySelector("form").elements.titre.focus();
  m.querySelector("form").addEventListener("submit",ev=>{ev.preventDefault();tkCreate(m);});
}
async function tkCreate(m){
  const form=m.querySelector("form"),err=m.querySelector(".form-error"),f=form.elements;
  const titre=f.titre.value.trim();err.textContent="";
  if(titre.length<3){err.textContent="Le titre est obligatoire (3 caractères minimum).";return;}
  if(tkState.busy)return;tkState.busy=true;
  const btn=form.querySelector("button[type=submit]");btn.disabled=true;
  const db=tkDb(),ts=tkTs(),year=new Date().getFullYear(),photos=tkState.photos.slice(),aUid=f.assignee.value;
  const asg=tkState.dir.find(d=>d.id===aUid);
  const base={titre,kind:f.kind.value,priorite:f.priorite.value,status:"Ouvert",machine:f.machine.value,description:f.description.value.trim(),
    assigneeUid:aUid,assigneeName:aUid?(asg?.displayName||asg?.email||""):"",breakdownRef:"",
    createdBy:tkState.email,createdByUid:tkState.uid,createdByName:tkState.name,createdAt:ts,updatedAt:ts,updatedBy:tkState.email,
    lastMessageAt:ts,lastMessageByUid:tkState.uid,lastMessageByName:tkState.name,lastMessagePreview:(f.description.value.trim()||titre).slice(0,80),msgCount:1};
  const prefs=tkPhotoRefs(db,photos);
  const msg=mid=>({kind:"msg",text:base.description||titre,photos:prefs.map((r,i)=>({id:r.id,thumb:photos[i].thumb})),authorUid:tkState.uid,authorName:tkState.name,authorRole:currentRole,createdAt:ts});
  try{
    let ref,queued=false;
    if(navigator.onLine){
      const cref=db.collection("counters").doc("tickets");
      ref=await db.runTransaction(async tx=>{
        const s=await tx.get(cref),n=(s.exists?(s.data().n||0):0)+1,r=`TKT-${year}-${String(n).padStart(4,"0")}`,tref=db.collection("tickets").doc(r),mref=tref.collection("messages").doc();
        tx.set(cref,{n});tx.set(tref,{...base,ref:r});tx.set(mref,msg(mref.id));
        prefs.forEach((p,i)=>tx.set(p,tkPhotoDoc(r,mref.id,photos[i],ts)));
        return r;
      });
    }else{ // hors-ligne : référence de secours unique, ticket + message + photos partent dans le même lot
      ref=`TKT-${year}-L${db.collection("x").doc().id.slice(0,8).toUpperCase()}`;
      const tref=db.collection("tickets").doc(ref),mref=tref.collection("messages").doc(),b=db.batch();
      b.set(tref,{...base,ref});b.set(mref,msg(mref.id));prefs.forEach((p,i)=>b.set(p,tkPhotoDoc(ref,mref.id,photos[i],ts)));
      b.commit().catch(e=>notify("Ticket refusé par le serveur : "+(e.code||e.message)));queued=true;
    }
    appendAudit("CRÉATION","Tickets",ref,null,{titre,kind:base.kind,priorite:base.priorite,machine:base.machine,assignee:base.assigneeName},"Ticket créé : "+titre);
    m.remove();tkState.photos=[];tkState.busy=false;tkState.filter=tkState.filter==="unread"?"open":tkState.filter;
    notify(queued?"Ticket enregistré hors-ligne : envoi automatique au retour du réseau.":"Ticket "+ref+" créé.");
    if(currentPage==="tickets"){tkDrawList();tkOpen(ref);}
  }catch(ex){
    console.error(ex);tkState.busy=false;btn.disabled=false;
    err.textContent=ex.code==="permission-denied"?"Action refusée : droits insuffisants ou règles Firestore V2.5.0 non déployées.":"Création impossible : "+(ex.message||ex.code);
  }
}

// ---------- Statut / priorité / assignation (chaque changement laisse une trace dans le fil) ----------
async function tkFlow(t,patch,sysText,audit){
  if(tkState.busy)return;tkState.busy=true;
  const db=tkDb(),ts=tkTs(),b=db.batch(),tref=db.collection("tickets").doc(t.ref),mref=tref.collection("messages").doc();
  const upd={...patch,updatedAt:ts,updatedBy:tkState.email,lastMessageAt:ts,lastMessageByUid:tkState.uid,lastMessageByName:tkState.name,lastMessagePreview:sysText.slice(0,80),msgCount:firebase.firestore.FieldValue.increment(1)};
  if(patch.status==="Clos"){upd.closedAt=ts;upd.closedBy=tkState.email;}
  b.update(tref,upd);
  b.set(mref,{kind:"system",text:sysText+" — "+tkState.name,authorUid:tkState.uid,authorName:tkState.name,authorRole:currentRole,createdAt:ts});
  try{
    const r=await saveOrQueue(b.commit());
    appendAudit("MODIFICATION","Tickets",t.ref,{status:t.status,priorite:t.priorite,assignee:t.assigneeName||""},patch,audit||sysText);
    if(r!=="ok")notify(queuedMessage());
  }catch(ex){notify(ex.code==="permission-denied"?"Action refusée : droits insuffisants pour ce ticket.":"Modification impossible : "+(ex.message||ex.code));tkDrawHead();}
  tkState.busy=false;
}
function tkAssignPatch(uid){
  const d=tkState.dir.find(x=>x.id===uid);
  return {assigneeUid:uid,assigneeName:uid?(d?.displayName||d?.email||""):""};
}
async function tkBreakdown(t){
  if(!navigator.onLine){notify("La déclaration d'une panne nécessite une connexion.");return;}
  if(!t.machine||t.breakdownRef)return;
  try{
    const ref=await createNumbered("breakdowns",{machine:t.machine,incident:String(t.titre).slice(0,150),statut:"Déclarée",priorite:t.priorite,dateDeclaration:localISODate(),notes:("Créée depuis le ticket "+t.ref+(t.description?" — "+t.description:"")).slice(0,500),createdAt:tkTs(),createdBy:tkState.email});
    appendAudit("CRÉATION","Pannes",ref,null,{machine:t.machine,incident:t.titre,source:t.ref},"Panne créée depuis le ticket "+t.ref);
    await tkFlow(t,{breakdownRef:ref},"Panne "+ref+" déclarée","Ticket "+t.ref+" lié à la panne "+ref);
    notify("Panne "+ref+" déclarée.");
  }catch(ex){notify(ex.code==="permission-denied"?"Déclaration refusée : droits insuffisants.":"Déclaration impossible : "+(ex.message||ex.code));}
}

// ---------- Événements (délégation, liée une seule fois) ----------
document.addEventListener("click",ev=>{
  if(currentPage!=="tickets"&&!ev.target.closest("#tk-modal"))return;
  let b;
  if(b=ev.target.closest("[data-tk-open]"))tkOpen(b.dataset.tkOpen);
  else if(ev.target.closest("[data-tk-back]"))tkClose();
  else if(b=ev.target.closest("[data-tk-filter]")){tkState.filter=b.dataset.tkFilter;tkDrawList();}
  else if(ev.target.closest("[data-tk-new]"))tkOpenNew();
  else if(ev.target.closest("[data-tk-cancel]")){document.getElementById("tk-modal")?.remove();tkState.photos=[];}
  else if(b=ev.target.closest("[data-tk-rmphoto]")){tkState.photos.splice(Number(b.dataset.tkRmphoto),1);tkDrawPhotos();}
  else if(b=ev.target.closest("[data-tk-full]"))tkShowFull(b.dataset.tkFull);
  else if(ev.target.closest("[data-tk-take]")){
    const t=tkState.rows.find(x=>x.ref===tkState.openRef);if(!t)return;
    const p={assigneeUid:tkState.uid,assigneeName:tkState.name};if(t.status==="Ouvert")p.status="En cours";
    tkFlow(t,p,"Pris en charge par "+tkState.name);
  }
  else if(ev.target.closest("[data-tk-breakdown]")){const t=tkState.rows.find(x=>x.ref===tkState.openRef);if(t)tkBreakdown(t);}
});
document.addEventListener("change",ev=>{
  const inp=ev.target.closest&&ev.target.closest("[data-tk-file]");
  if(inp&&inp.files&&inp.files.length){const fl=[...inp.files];inp.value="";tkAddPhotos(fl);return;}
  if(currentPage!=="tickets")return;
  const t=tkState.rows.find(x=>x.ref===tkState.openRef);if(!t)return;
  const s=ev.target;
  if(s.matches("[data-tk-status]")&&s.value!==t.status)tkFlow(t,{status:s.value},"Statut : "+t.status+" → "+s.value);
  else if(s.matches("[data-tk-prio]")&&s.value!==t.priorite)tkFlow(t,{priorite:s.value},"Priorité : "+t.priorite+" → "+s.value);
  else if(s.matches("[data-tk-assign]")&&s.value!==(t.assigneeUid||"")){
    const p=tkAssignPatch(s.value);tkFlow(t,p,p.assigneeUid?"Assigné à "+p.assigneeName:"Assignation retirée");
  }
});
document.addEventListener("submit",ev=>{
  const f=ev.target.closest&&ev.target.closest("[data-tk-send]");
  if(f){ev.preventDefault();tkSend(f);}
});
document.addEventListener("keydown",ev=>{
  if(ev.key==="Enter"&&!ev.shiftKey&&ev.target.matches&&ev.target.matches(".tk-compose textarea")&&window.matchMedia("(min-width:761px)").matches){ev.preventDefault();ev.target.form.requestSubmit();}
});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&currentPage==="tickets")tkMarkRead();});
