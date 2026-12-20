// ACTI-FORAGE GMAO PRO V2.4.0 — inspections avant prise de poste (checklist par engin, panne automatique).
const INSP_MAX=2000,INSP_PH_ITEM=2,INSP_PH_TOTAL=6,INSP_PH_CHARS=220000;
const inspState={rows:[],unsub:null,error:"",range:"30",dirty:false,machine:"",busy:false,photos:{},pending:0};
function inspDb(){return window.ACTI_FIREBASE?.db;}
function inspCanWrite(){return ["admin","manager","technician"].includes(currentRole);}
function inspNum(v){return Number(v||0);}
// En ligne : on attend la confirmation du serveur (max 4 s). Hors-ligne : l'écriture est déjà en file locale, on ne fait pas attendre l'opérateur.
async function inspCommit(promise){
 if(navigator.onLine)return (await saveOrQueue(promise))==="ok";
 promise.catch(err=>notify("Une saisie en attente a été refusée par le serveur : "+(err.code||err.message)));
 return false;
}

// Photo : réduite et recompressée dans le téléphone (≈100-200 Ko) avant enregistrement dans Firestore.
async function inspCompress(file){
 let bmp;
 try{bmp=await createImageBitmap(file,{imageOrientation:"from-image"});}
 catch(_){bmp=await new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(file);im.onload=()=>{URL.revokeObjectURL(u);ok(im);};im.onerror=()=>ko(new Error("Image illisible"));im.src=u;});}
 const W0=bmp.width||bmp.naturalWidth,H0=bmp.height||bmp.naturalHeight;if(!W0||!H0)throw new Error("Image illisible");
 let side=1280,q=0.72;
 for(let i=0;i<8;i++){
  const k=Math.min(1,side/Math.max(W0,H0)),w=Math.max(1,Math.round(W0*k)),h=Math.max(1,Math.round(H0*k));
  const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,w,h);g.drawImage(bmp,0,0,w,h);
  const data=c.toDataURL("image/jpeg",q);
  if(data.length<=INSP_PH_CHARS){if(bmp.close)bmp.close();return {data,w,h};}
  if(q>0.5)q-=0.08;else{side=Math.round(side*0.8);}
 }
 throw new Error("Photo trop lourde");
}
async function inspAddPhotos(itemId,files){
 const list=inspState.photos[itemId]||(inspState.photos[itemId]=[]);
 for(const f of files){
  const total=Object.values(inspState.photos).reduce((a,l)=>a+l.length,0);
  if(list.length>=INSP_PH_ITEM){notify("Maximum "+INSP_PH_ITEM+" photos par point.");break;}
  if(total>=INSP_PH_TOTAL){notify("Maximum "+INSP_PH_TOTAL+" photos par inspection.");break;}
  if(!/^image\//.test(f.type||"")){notify("Fichier ignoré : ce n'est pas une image.");continue;}
  inspState.pending++;inspDrawThumbs(itemId,true);
  try{list.push(await inspCompress(f));}catch(ex){console.error(ex);notify("Photo non ajoutée : "+(ex.message||"erreur"));}
  finally{inspState.pending--;}
 }
 inspDrawThumbs(itemId);
}
function inspDrawThumbs(itemId,loading){
 const box=document.querySelector(`[data-thumbs="${itemId}"]`);if(!box)return;
 const l=inspState.photos[itemId]||[];
 box.innerHTML=l.map((p,i)=>`<span class="insp-th"><img src="${p.data}" alt="Photo ${i+1}"><button type="button" data-rm="${itemId}:${i}" aria-label="Retirer la photo">×</button></span>`).join("")+(loading?'<span class="insp-th wait">…</span>':"");
}

// Points de contrôle : socle commun + points propres au type d'engin. crit:1 = point de sécurité (panne « Critique » si anomalie).
const INSP_COMMON=[
 {id:"huile_moteur",l:"Niveau d'huile moteur",c:"Niveaux"},
 {id:"refroid",l:"Niveau de liquide de refroidissement",c:"Niveaux"},
 {id:"fuites",l:"Aucune fuite visible (huile, eau, carburant)",c:"Fuites"},
 {id:"frein_park",l:"Frein de stationnement",c:"Freins",crit:1},
 {id:"recul",l:"Avertisseur de recul et klaxon",c:"Sécurité",crit:1},
 {id:"feux",l:"Feux, gyrophare et rétroviseurs",c:"Sécurité"},
 {id:"extincteur",l:"Extincteur présent et en date",c:"Sécurité",crit:1},
 {id:"ceinture",l:"Ceinture de sécurité et siège",c:"Sécurité"},
 {id:"alarmes",l:"Aucune alarme au tableau de bord",c:"Général"},
 {id:"acces",l:"Cabine, vitres, échelle et marches en bon état",c:"Général"}
];
const INSP_KIND={
 camion:[{id:"frein_serv",l:"Freins de service (pédale ferme, pas de fuite d'air/huile)",c:"Freins",crit:1},{id:"direction",l:"Direction (pas de jeu anormal)",c:"Sécurité",crit:1},{id:"pneus",l:"Pneus : pression, usure, coupures",c:"Roulage"},{id:"benne",l:"Benne, vérins et verrous de sécurité",c:"Équipement"},{id:"huile_hyd",l:"Niveau d'huile hydraulique",c:"Niveaux"},{id:"huile_trans",l:"Niveau d'huile de transmission",c:"Niveaux"}],
 pelle:[{id:"huile_hyd",l:"Niveau d'huile hydraulique",c:"Niveaux"},{id:"flexibles",l:"Flexibles et vérins sans fuite",c:"Fuites"},{id:"godet",l:"Godet, dents et attaches",c:"Équipement"},{id:"chenilles",l:"Chenilles / train de roulement",c:"Roulage"},{id:"arret_urg",l:"Arrêt d'urgence fonctionnel",c:"Sécurité",crit:1},{id:"graissage",l:"Graissage des articulations effectué",c:"Entretien"}],
 foreuse:[{id:"huile_hyd",l:"Niveau d'huile hydraulique",c:"Niveaux"},{id:"flexibles",l:"Flexibles et vérins sans fuite",c:"Fuites"},{id:"mat",l:"Mât, vérins et stabilisateurs",c:"Équipement"},{id:"taillant",l:"Taillant et tiges : usure, état",c:"Outils de forage"},{id:"rotary",l:"Tête de rotation / marteau sans fuite",c:"Équipement"},{id:"huile_comp",l:"Niveau d'huile du compresseur",c:"Niveaux"},{id:"arret_urg",l:"Arrêt d'urgence et protections en place",c:"Sécurité",crit:1}],
 dozer:[{id:"huile_hyd",l:"Niveau d'huile hydraulique",c:"Niveaux"},{id:"chenilles",l:"Chenilles / train de roulement",c:"Roulage"},{id:"lame",l:"Lame, vérins et attaches",c:"Équipement"},{id:"frein_serv",l:"Freins / direction (embrayages)",c:"Freins",crit:1},{id:"graissage",l:"Graissage des articulations effectué",c:"Entretien"}],
 chargeuse:[{id:"huile_hyd",l:"Niveau d'huile hydraulique",c:"Niveaux"},{id:"frein_serv",l:"Freins de service",c:"Freins",crit:1},{id:"direction",l:"Direction et articulation centrale",c:"Sécurité",crit:1},{id:"pneus",l:"Pneus : pression, usure, coupures",c:"Roulage"},{id:"godet",l:"Godet, dents et attaches",c:"Équipement"}],
 niveleuse:[{id:"huile_hyd",l:"Niveau d'huile hydraulique",c:"Niveaux"},{id:"frein_serv",l:"Freins de service",c:"Freins",crit:1},{id:"direction",l:"Direction",c:"Sécurité",crit:1},{id:"pneus",l:"Pneus : pression, usure",c:"Roulage"},{id:"lame",l:"Lame et cercle de rotation",c:"Équipement"}],
 compresseur:[{id:"huile_comp",l:"Niveau d'huile du compresseur",c:"Niveaux"},{id:"filtre_air",l:"Filtre à air non colmaté",c:"Filtration"},{id:"carburant",l:"Niveau de carburant",c:"Niveaux"},{id:"arret_urg",l:"Arrêt d'urgence et protections en place",c:"Sécurité",crit:1},{id:"flexibles_air",l:"Flexibles et raccords d'air en bon état",c:"Fuites"}],
 groupe:[{id:"carburant",l:"Niveau de carburant",c:"Niveaux"},{id:"batterie",l:"Batterie et bornes",c:"Électricité"},{id:"filtre_air",l:"Filtre à air non colmaté",c:"Filtration"},{id:"arret_urg",l:"Arrêt d'urgence et protections en place",c:"Sécurité",crit:1}],
 leger:[{id:"frein_serv",l:"Freins de service",c:"Freins",crit:1},{id:"pneus",l:"Pneus : pression, usure, roue de secours",c:"Roulage"},{id:"trousse",l:"Trousse de secours et triangle",c:"Sécurité"}]
};
function inspKind(e){
 const s=((e.type||"")+" "+(e.designation||"")).toUpperCase();
 if(s.includes("FOREUSE"))return "foreuse";if(s.includes("PELLE"))return "pelle";if(s.includes("CAMION"))return "camion";
 if(s.includes("DOZER"))return "dozer";if(s.includes("CHARGEUSE"))return "chargeuse";if(s.includes("NIVELEUSE"))return "niveleuse";
 if(s.includes("COMPRESSEUR"))return "compresseur";if(s.includes("GROUPE"))return "groupe";if(/V[ÉE]HICULE/.test(s))return "leger";return "";
}
function inspItems(e){return [...INSP_COMMON,...(INSP_KIND[inspKind(e)]||[])];}

function startInspections(){
 stopInspections();const db=inspDb();if(!db)return;
 inspState.unsub=db.collection("inspections").where("inspectDate",">=",sinceISO(95)).orderBy("inspectDate","desc").limit(INSP_MAX).onSnapshot(s=>{
  inspState.rows=s.docs.map(d=>({id:d.id,...d.data()}));inspState.trunc=s.size>=INSP_MAX;inspState.error="";
  if(currentPage==="inspections")inspRefreshDynamic();
 },e=>{console.error("inspections",e);inspState.error=e.code==="permission-denied"?"Accès refusé : déployez les règles Firestore V2.4.1.":e.message||"Lecture des inspections impossible.";if(currentPage==="inspections")inspRefreshDynamic();});
}
function stopInspections(){if(inspState.unsub){inspState.unsub();inspState.unsub=null;}inspState.rows=[];inspState.error="";inspState.range="30";inspState.dirty=false;inspState.machine="";}

function inspInRange(date,days){if(!date)return false;const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-days+1);return new Date(date+"T00:00:00")>=from;}
function inspData(){
 const days=Number(inspState.range)||30,all=inspState.rows.filter(x=>inspInRange(x.inspectDate,days)),rows=all.filter(x=>!x.voided);
 const t=localISODate(),todayRows=rows.filter(x=>x.inspectDate===t),done=new Set(todayRows.map(x=>x.machineCode));
 return {days,all,rows,todayRows,notDone:parc.filter(e=>!done.has(e.code)),anomalies:rows.filter(x=>x.result==="Anomalie").length,doneToday:done.size};
}

function renderInspections(){
 inspState.dirty=false;inspState.machine="";inspState.photos={};
 const can=inspCanWrite(),user=window.ACTI_FIREBASE?.auth?.currentUser,who=(document.querySelector(".profile b")?.textContent||"").trim()||user?.displayName||user?.email||"";
 const opts=parc.map(e=>`<option value="${esc(e.code)}">${esc(e.code)} · ${esc(e.designation||e.type||"")}</option>`).join("");
 content.innerHTML=`<div class="panel-head"><div><h2>Inspections avant prise de poste</h2><small>Checklist par engin sur téléphone. Toute anomalie crée automatiquement une panne.</small></div><select id="insp-range" class="mini"><option value="7"${inspState.range==="7"?" selected":""}>7 derniers jours</option><option value="30"${inspState.range==="30"?" selected":""}>30 derniers jours</option><option value="90"${inspState.range==="90"?" selected":""}>90 derniers jours</option></select></div>
 <div id="insp-top"></div>
 <section class="panel"><h3>Nouvelle inspection</h3>${can?`<form id="insp-form" class="shift-form" novalidate>
  <label>Date *<input name="inspectDate" type="date" value="${localISODate()}" required></label><label>Poste *<select name="shift"><option>Jour</option><option>Nuit</option></select></label>
  <label>Engin *<select name="machineCode" required><option value="">Choisir l'engin</option>${opts}</select></label><label>Compteur (h)<input name="meterHours" type="number" min="0" step="0.1" inputmode="decimal"></label>
  <label class="wide">Inspecteur *<input name="inspector" maxlength="100" required value="${esc(who)}"></label>
  <div class="wide" id="insp-checklist"><p class="empty">Choisissez un engin pour afficher sa checklist.</p></div>
  <label class="wide">Observations<textarea name="notes" rows="2" maxlength="500"></textarea></label>
  <p class="form-error wide" id="insp-error" role="alert"></p>
  <div class="wide"><button class="action" type="submit" id="insp-submit">Enregistrer l'inspection</button></div></form>`:'<p class="empty">Accès en lecture seule.</p>'}</section>
 <div id="insp-bottom"></div>`;
 document.getElementById("insp-range").addEventListener("change",e=>{inspState.range=e.target.value;inspRefreshDynamic();});
 const form=document.getElementById("insp-form");
 if(form){
  form.addEventListener("input",()=>{inspState.dirty=true;});
  form.elements.machineCode.addEventListener("change",e=>{inspState.machine=e.target.value;inspDrawChecklist();});
  form.addEventListener("submit",inspSave);
 }
 inspRefreshDynamic();
}
function inspDrawChecklist(){
 const box=document.getElementById("insp-checklist");if(!box)return;
 const e=parc.find(x=>x.code===inspState.machine);
 if(!e){box.innerHTML='<p class="empty">Choisissez un engin pour afficher sa checklist.</p>';return;}
 const items=inspItems(e);inspState.photos={};
 box.innerHTML=`<div class="insp-bar"><b id="insp-progress">0 / ${items.length}</b><button type="button" class="mini" id="insp-allok">Tout conforme</button></div>`+items.map(it=>`<div class="insp-item${it.crit?" crit":""}" data-id="${it.id}"><div class="insp-q"><small>${esc(it.c)}${it.crit&&it.c!=="Sécurité"?" · sécurité":""}</small>${esc(it.l)}</div><div class="insp-seg"><label><input type="radio" name="a_${it.id}" value="OK"><span class="ok">OK</span></label><label><input type="radio" name="a_${it.id}" value="NOK"><span class="nok">Anomalie</span></label><label><input type="radio" name="a_${it.id}" value="NA"><span class="na">N/A</span></label></div><input class="insp-c" name="c_${it.id}" maxlength="200" placeholder="Décrivez l'anomalie *" hidden><div class="insp-ph" hidden><label class="mini insp-photo-btn">📷 Ajouter une photo<input type="file" accept="image/*" multiple hidden data-photo="${it.id}"></label><span class="insp-thumbs" data-thumbs="${it.id}"></span></div></div>`).join("");
 const upd=()=>{let n=0;box.querySelectorAll(".insp-item").forEach(row=>{const sel=row.querySelector("input[type=radio]:checked");if(sel)n++;const isN=!!sel&&sel.value==="NOK";row.querySelector(".insp-c").hidden=!isN;row.querySelector(".insp-ph").hidden=!isN;if(!isN&&inspState.photos[row.dataset.id]){delete inspState.photos[row.dataset.id];inspDrawThumbs(row.dataset.id);}row.classList.toggle("is-nok",!!sel&&sel.value==="NOK");});document.getElementById("insp-progress").textContent=n+" / "+items.length;};
 box.addEventListener("change",ev=>{upd();const inp=ev.target.closest&&ev.target.closest("input[data-photo]");if(inp&&inp.files&&inp.files.length){const fl=[...inp.files];inp.value="";inspAddPhotos(inp.dataset.photo,fl);}});
 box.addEventListener("click",ev=>{const b=ev.target.closest("[data-rm]");if(!b)return;const[id,i]=b.dataset.rm.split(":");(inspState.photos[id]||[]).splice(Number(i),1);inspDrawThumbs(id);});
 document.getElementById("insp-allok").addEventListener("click",()=>{box.querySelectorAll(".insp-item").forEach(row=>{if(!row.querySelector("input[type=radio]:checked"))row.querySelector("input[value=OK]").checked=true;});inspState.dirty=true;upd();});
}

async function inspSave(ev){
 ev.preventDefault();if(inspState.busy)return;if(inspState.pending>0){const er=document.getElementById("insp-error");if(er)er.textContent="Une photo est encore en cours de traitement, patientez une seconde.";return;}
 const form=ev.currentTarget,err=document.getElementById("insp-error"),user=window.ACTI_FIREBASE?.auth?.currentUser,db=inspDb();
 err.textContent="";if(!user||!db){err.textContent="Session Firebase absente.";return;}
 const e=parc.find(x=>x.code===form.elements.machineCode.value);
 if(!e){err.textContent="Choisissez l'engin inspecté.";return;}
 const inspector=form.elements.inspector.value.trim();if(!inspector){err.textContent="Renseignez le nom de l'inspecteur.";return;}
 const items=[];
 for(const it of inspItems(e)){
  const sel=form.querySelector(`input[name="a_${it.id}"]:checked`);
  if(!sel){err.textContent="Répondez à tous les points : « "+it.l+" » n'est pas renseigné.";return;}
  const comment=String(form.elements["c_"+it.id]?.value||"").trim();
  if(sel.value==="NOK"&&comment.length<3){err.textContent="Décrivez l'anomalie : « "+it.l+" ».";return;}
  items.push({id:it.id,label:it.l,cat:it.c,crit:!!it.crit,status:sel.value,comment:sel.value==="NOK"?comment:""});
 }
 const nok=items.filter(x=>x.status==="NOK"),photos=nok.flatMap(it=>(inspState.photos[it.id]||[]).map(p=>({...p,itemId:it.id,label:it.label}))),meter=form.elements.meterHours.value===""?null:Number(form.elements.meterHours.value);
 if(meter!==null&&!(meter>=0)){err.textContent="Compteur invalide.";return;}
 const ts=firebase.firestore.FieldValue.serverTimestamp(),insRef=db.collection("inspections").doc();
 const data={inspectDate:form.elements.inspectDate.value,shift:form.elements.shift.value,machineCode:e.code,machineLabel:String(e.designation||e.type||"").slice(0,100),inspector,meterHours:meter,result:nok.length?"Anomalie":"Conforme",blocking:nok.some(x=>x.crit),nokCount:nok.length,items,notes:form.elements.notes.value.trim(),breakdownRef:"",photoCount:photos.length,createdBy:user.email||"",createdByUid:user.uid,createdAt:ts,clientAt:new Date().toISOString()};
 if(!data.inspectDate){err.textContent="Date obligatoire.";return;}
 inspState.busy=true;const btn=document.getElementById("insp-submit");btn.disabled=true;
 try{
  let msg="Inspection enregistrée : engin conforme.",queued=false;
  if(nok.length){
   const bd=inspBreakdownFields(data,nok,insRef.id,user,ts);let ref=null;
   if(navigator.onLine){try{ref=await Promise.race([createNumbered("breakdowns",bd),new Promise((_,rej)=>setTimeout(()=>rej(new Error("délai dépassé")),8000))]);}catch(x){console.warn("Numérotation des pannes indisponible, référence de secours utilisée :",x&&(x.code||x.message));}}
   if(ref){data.breakdownRef=ref;queued=!(await inspCommit(insRef.set(data)));}
   else{ // hors-ligne : référence de secours unique, les deux documents partent dans le même lot
    ref="PAN-"+new Date().getFullYear()+"-I"+insRef.id.slice(0,8).toUpperCase();data.breakdownRef=ref;
    const b=db.batch();b.set(db.collection("breakdowns").doc(ref),{...bd,ref});b.set(insRef,data);queued=!(await inspCommit(b.commit()));
   }
   appendAudit("CRÉATION","Pannes",ref,null,{machine:data.machineCode,incident:bd.incident,priorite:bd.priorite,source:"inspection"},"Panne créée automatiquement par l'inspection du "+data.inspectDate);
   msg="Anomalie signalée : panne "+ref+" créée ("+bd.priorite+")."+(data.blocking?" Point de sécurité défaillant : ne pas démarrer l'engin.":"");
  }else{queued=!(await inspCommit(insRef.set(data)));}
  if(photos.length){const pb=db.batch();photos.forEach(p=>pb.set(db.collection("inspectionPhotos").doc(),{inspectionId:insRef.id,machineCode:e.code,inspectDate:data.inspectDate,itemId:p.itemId,itemLabel:p.label,breakdownRef:data.breakdownRef,mime:"image/jpeg",data:p.data,w:p.w,h:p.h,createdBy:user.email||"",createdByUid:user.uid,createdAt:ts}));if(!(await inspCommit(pb.commit())))queued=true;msg+=" "+photos.length+" photo(s) jointe(s).";}
  appendAudit("CRÉATION","Inspection avant poste",e.code,null,{...data,createdAt:undefined,items:undefined},"Inspection "+data.inspectDate+" · "+data.shift+" · "+data.result+(nok.length?" ("+nok.length+" anomalie(s))":""));
  notify(queued?msg+" "+(navigator.onLine?"(en attente de confirmation du serveur)":"(enregistré hors-ligne, envoi automatique au retour du réseau)"):msg);
  inspState.busy=false;renderInspections();
 }catch(ex){console.error(ex);inspState.busy=false;btn.disabled=false;err.textContent=ex.code==="permission-denied"?"Action refusée : droits insuffisants ou règles Firestore V2.4.1 non déployées.":"Enregistrement impossible : "+(ex.message||ex.code);}
}
function inspBreakdownFields(d,nok,insId,user,ts){
 const prio=nok.some(x=>x.crit)?"Critique":(nok.length>=3?"Haute":"Moyenne");
 return {machine:d.machineCode,incident:("Inspection avant poste : "+nok.map(x=>x.label).join(" ; ")).slice(0,150),priorite:prio,statut:"Déclarée",dateDeclaration:d.inspectDate,diagnostic:"",meterAtFailure:d.meterHours,downtimeHours:null,notes:nok.map(x=>"• "+x.label+" — "+x.comment).join("\n").slice(0,500),source:"inspection",inspectionId:insId,inspector:d.inspector,updatedAt:ts,updatedBy:user.email||"",createdAt:ts,createdBy:user.email||""};
}

function inspRefreshDynamic(){
 const top=document.getElementById("insp-top"),bot=document.getElementById("insp-bottom");if(!top||!bot)return;
 const d=inspData();
 top.innerHTML=`${inspState.error?`<div class="notice warn">${esc(inspState.error)}</div>`:""}${inspState.trunc?`<div class="notice warn">Limite de ${INSP_MAX} inspections atteinte : réduisez la période.</div>`:""}
 <div class="kpis insp-kpis"><div class="kpi navy"><label>Inspections aujourd'hui</label><strong>${d.todayRows.length}</strong><small>hors annulées</small></div><div class="kpi green"><label>Engins inspectés</label><strong>${d.doneToday} / ${parc.length}</strong><small>aujourd'hui</small></div><div class="kpi orange"><label>Non inspectés</label><strong>${d.notDone.length}</strong><small>aujourd'hui</small></div><div class="kpi blue"><label>Anomalies (${d.days} j)</label><strong>${d.anomalies}</strong><small>sur ${d.rows.length} inspections</small></div></div>
 ${d.notDone.length&&parc.length?`<section class="panel"><h3>Engins sans inspection aujourd'hui</h3><div class="insp-chips">${d.notDone.map(x=>`<span>${esc(x.code)}</span>`).join("")}</div></section>`:""}`;
 const can=currentRole==="admin"||currentRole==="manager";
 const rows=d.all.slice(0,300).map(x=>`<tr${voidStyle(x)}><td><b>${esc(x.machineCode||"—")}</b><small class="audit-sub">${esc(x.inspector||"—")}</small></td><td>${esc(fmtDate(x.inspectDate))}<small class="audit-sub">${esc(x.shift||"—")}</small></td><td><span class="tag ${x.result==="Anomalie"?"bad":"good"}">${esc(x.result||"—")}</span>${inspNum(x.nokCount)?`<small class="audit-sub">${inspNum(x.nokCount)} point(s)${x.photoCount?" · 📷 "+x.photoCount:""}</small>`:""}</td><td>${esc(x.breakdownRef||"—")}${voidInfo(x)}</td><td><button type="button" class="mini" data-insp-view="${esc(x.id)}">Voir</button> ${can?voidBtn("inspections",x,(x.machineCode||"")+" · "+(x.inspectDate||"")):""}</td></tr>`).join("")||'<tr><td colspan="5" class="empty">Aucune inspection pour cette période.</td></tr>';
 bot.innerHTML=`<section class="panel"><div class="advanced-filter-title"><h3>Historique des inspections</h3><button class="mini" id="insp-export" type="button">Exporter CSV</button></div><div class="table-wrap"><table class="insp-table"><thead><tr><th>Engin</th><th>Date</th><th>Résultat</th><th>Panne</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
 document.getElementById("insp-export").addEventListener("click",()=>inspExport(d));
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-insp-view]");if(!b)return;
 const x=inspState.rows.find(r=>r.id===b.dataset.inspView);if(!x)return;
 const m=document.createElement("div");m.className="modal-back";
 const li=(x.items||[]).filter(i=>i.status!=="NA").map(i=>`<tr><td>${esc(i.label)}</td><td><span class="tag ${i.status==="NOK"?"bad":"good"}">${i.status==="NOK"?"Anomalie":"OK"}</span>${i.comment?"<br><small>"+esc(i.comment)+"</small>":""}</td></tr>`).join("");
 m.innerHTML=`<div class="modal"><h3>${esc(x.machineCode)} · ${esc(fmtDate(x.inspectDate))} · ${esc(x.shift)}</h3><p>Inspecteur : ${esc(x.inspector)}${x.meterHours!=null?" · Compteur : "+esc(x.meterHours)+" h":""}${x.breakdownRef?" · Panne : "+esc(x.breakdownRef):""}</p><div class="table-wrap"><table><tbody>${li}</tbody></table></div>${x.notes?"<p><b>Observations :</b> "+esc(x.notes)+"</p>":""}<div class="modal-actions"><button type="button" class="action" data-insp-close>Fermer</button></div></div>`;
 m.addEventListener("click",ev=>{if(ev.target===m||ev.target.closest("[data-insp-close]"))m.remove();});document.body.appendChild(m);
 if(x.photoCount&&inspDb()){
  const holder=document.createElement("div");holder.innerHTML='<p><b>Photos</b></p><div class="insp-gal"><small>Chargement des photos…</small></div>';m.querySelector(".modal").insertBefore(holder,m.querySelector(".modal-actions"));
  inspDb().collection("inspectionPhotos").where("inspectionId","==",x.id).get().then(sn=>{
   const g=holder.querySelector(".insp-gal"),ph=sn.docs.map(d=>d.data());
   g.innerHTML=ph.length?ph.map(d=>`<figure><img class="insp-ph-img" src="${esc(d.data)}" alt="${esc(d.itemLabel||"Photo")}"><figcaption>${esc(d.itemLabel||"")}</figcaption></figure>`).join(""):"<small>Aucune photo trouvée.</small>";
  }).catch(er=>{holder.querySelector(".insp-gal").innerHTML="<small>Photos indisponibles : "+esc(er.code||er.message)+"</small>";});
 }
});
document.addEventListener("click",e=>{
 const im=e.target.closest(".insp-ph-img");if(!im)return;
 const v=document.createElement("div");v.className="modal-back insp-viewer";v.innerHTML='<img src="'+im.src+'" alt="">';v.addEventListener("click",()=>v.remove());document.body.appendChild(v);
});
function inspExport(d){
 const cols=["Date","Poste","Engin","Inspecteur","Compteur_h","Resultat","Anomalies","Points_en_anomalie","Panne","Annulee"];
 const rows=d.all.map(x=>[x.inspectDate,x.shift,x.machineCode,x.inspector,x.meterHours,x.result,x.nokCount,(x.items||[]).filter(i=>i.status==="NOK").map(i=>i.label+" ("+i.comment+")").join(" | "),x.breakdownRef,x.voided?"oui":""]);
 const csv="\ufeff"+[cols,...rows].map(r=>r.map(v=>csvQ(v)).join(";")).join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="ACTI-FORAGE_inspections_"+localISODate()+".csv";a.click();URL.revokeObjectURL(a.href);
}
// Si le parc arrive après l'ouverture de la page, on rafraîchit la liste des engins tant que rien n'est saisi.
(function(){const orig=window.refreshParcViews;if(typeof orig!=="function")return;window.refreshParcViews=function(){orig.apply(this,arguments);if(currentPage==="inspections"&&!inspState.dirty&&!inspState.busy)renderInspections();};})();
