// ACTI-FORAGE GMAO PRO V2.6.7 — photos (upload compressé) et visionneuse zoomable.
// Les photos sont recompressées dans le navigateur ; la miniature est stockée dans la fiche, l'image complète dans recordPhotos/{id}.
(function(){
const LIMIT=330000; // caractères max du data-URL complet (règles Firestore : 400000)
const fullCache={};
const dbx=()=>window.ACTI_FIREBASE&&window.ACTI_FIREBASE.db;
const say=m=>{if(typeof notify==="function")notify(m);};

// ---------- Compression ----------
function readImg(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);res(i);};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("Image illisible"));};i.src=u;});}
function draw(img,max,q){const r=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*r)),h=Math.max(1,Math.round(img.naturalHeight*r)),c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);return c.toDataURL("image/jpeg",q);}
async function compress(file){
  if(!/^image\//.test(file.type||""))throw new Error("Ce fichier n'est pas une image");
  const img=await readImg(file);
  let data=draw(img,1600,.74);
  if(data.length>LIMIT)data=draw(img,1280,.68);
  if(data.length>LIMIT)data=draw(img,1024,.6);
  if(data.length>LIMIT)data=draw(img,800,.55);
  if(data.length>LIMIT)throw new Error("Photo trop lourde");
  return {data,thumb:draw(img,320,.7)};
}

// ---------- Bloc d'upload dans un formulaire ----------
window.phBlock=function(label){
  return `<div class="wide ph-block" data-ph><b class="ph-label">${label}</b><div class="ph-thumbs" data-ph-thumbs></div><div class="ph-actions"><label class="mini ph-btn">📷 Prendre une photo<input type="file" accept="image/*" capture="environment" hidden data-ph-file></label><label class="mini ph-btn">🖼 Choisir dans la galerie<input type="file" accept="image/*" multiple hidden data-ph-file></label></div><small class="ph-hint">Les photos sont réduites automatiquement. Touchez une photo pour l'agrandir.</small></div>`;
};
window.phBind=function(form,existing,max){
  const box=form.querySelector("[data-ph]");if(!box)return null;
  const st={kept:(existing||[]).slice(),added:[],removed:[],busy:0};
  const thumbs=box.querySelector("[data-ph-thumbs]");
  const total=()=>st.kept.length+st.added.length;
  const redraw=()=>{
    thumbs.innerHTML=st.kept.map((p,i)=>`<span class="ph-th"><img src="${p.thumb}" alt="Photo ${i+1}" data-ph-i="k:${i}"><button type="button" data-ph-rm="k:${i}" aria-label="Retirer la photo">×</button></span>`).join("")
      +st.added.map((p,i)=>`<span class="ph-th"><img src="${p.thumb}" alt="Nouvelle photo ${i+1}" data-ph-i="a:${i}"><button type="button" data-ph-rm="a:${i}" aria-label="Retirer la photo">×</button></span>`).join("")
      +(st.busy?'<span class="ph-th ph-wait">…</span>':"");
  };
  box.addEventListener("change",async ev=>{
    const inp=ev.target.closest("[data-ph-file]");if(!inp||!inp.files||!inp.files.length)return;
    const files=[...inp.files];inp.value="";
    for(const f of files){
      if(total()+st.busy>=max){say("Maximum "+max+" photos.");break;}
      st.busy++;redraw();
      try{const p=await compress(f);st.added.push(p);}catch(ex){console.error(ex);say("Photo non ajoutée : "+(ex.message||"erreur"));}
      st.busy--;redraw();
    }
  });
  box.addEventListener("click",ev=>{
    const rm=ev.target.closest("[data-ph-rm]");
    if(rm){const[w,i]=rm.dataset.phRm.split(":");if(w==="k")st.removed.push(st.kept.splice(Number(i),1)[0]);else st.added.splice(Number(i),1);redraw();return;}
    const im=ev.target.closest("[data-ph-i]");
    if(im){const items=st.kept.map(p=>({id:p.id,thumb:p.thumb})).concat(st.added.map(p=>({data:p.data,thumb:p.thumb})));const[w,i]=im.dataset.phI.split(":");phViewer(items,w==="k"?Number(i):st.kept.length+Number(i));}
  });
  redraw();
  return {state:st,busy:()=>st.busy>0};
};
// Enregistre les nouvelles photos / supprime les retirées ; renvoie la liste [{id,thumb}] à mettre dans la fiche.
window.phSave=async function(ctrl,col){
  if(!ctrl)return undefined;
  const db=dbx(),st=ctrl.state,b=db.batch(),ts=firebase.firestore.FieldValue.serverTimestamp(),email=(window.ACTI_FIREBASE.auth.currentUser||{}).email||"";
  const items=[];let ops=0;
  st.added.forEach(p=>{const r=db.collection("recordPhotos").doc();b.set(r,{col,data:p.data,thumb:p.thumb,createdAt:ts,createdBy:email});items.push({id:r.id,thumb:p.thumb});ops++;});
  st.removed.forEach(p=>{if(p&&p.id){b.delete(db.collection("recordPhotos").doc(p.id));ops++;}});
  if(ops)await b.commit();
  return st.kept.concat(items);
};
// Supprime les images complètes d'une fiche (lors de la suppression de la fiche).
window.phDeleteAll=async function(photos){try{const db=dbx(),b=db.batch();(photos||[]).forEach(p=>p&&p.id&&b.delete(db.collection("recordPhotos").doc(p.id)));if((photos||[]).length)await b.commit();}catch(ex){console.error(ex);}};
// Pour l'audit : ne pas copier les miniatures dans le journal.
window.phAudit=function(o){if(!o||!o.photos)return o;return Object.assign({},o,{photos:(o.photos||[]).length+" photo(s)"});};

// ---------- Visionneuse zoomable ----------
async function fullOf(item){
  if(item.data)return item.data;
  if(!item.id)return item.thumb;
  if(fullCache[item.id])return fullCache[item.id];
  const s=await dbx().collection("recordPhotos").doc(item.id).get();
  if(!s.exists)throw new Error("Photo introuvable");
  return (fullCache[item.id]=s.data().data);
}
function phViewer(items,start){
  items=(items||[]).filter(Boolean);if(!items.length)return;
  const prevFocus=document.activeElement;
  const el=document.createElement("div");el.className="ph-viewer";el.setAttribute("role","dialog");el.setAttribute("aria-label","Visionneuse de photos");
  el.innerHTML=`<div class="ph-stage"><img alt="Photo" draggable="false"></div><div class="ph-top"><span class="ph-count"></span><button type="button" data-v="close" aria-label="Fermer">✕</button></div><button type="button" class="ph-nav prev" data-v="prev" aria-label="Photo précédente">‹</button><button type="button" class="ph-nav next" data-v="next" aria-label="Photo suivante">›</button><div class="ph-bar"><button type="button" data-v="out" aria-label="Zoom arrière">−</button><button type="button" data-v="reset" aria-label="Taille d'origine">1:1</button><button type="button" data-v="in" aria-label="Zoom avant">+</button></div><div class="ph-msg" hidden></div>`;
  document.body.appendChild(el);document.body.classList.add("ph-lock");
  const stage=el.querySelector(".ph-stage"),img=stage.querySelector("img"),count=el.querySelector(".ph-count"),msg=el.querySelector(".ph-msg");
  let idx=Math.min(Math.max(0,start||0),items.length-1),scale=1,tx=0,ty=0;
  const pts=new Map();let pinch=null,drag=null,lastTap=0,swipe=null;
  const clamp=()=>{const w=img.clientWidth*scale,h=img.clientHeight*scale,mx=Math.max(0,(w-stage.clientWidth)/2),my=Math.max(0,(h-stage.clientHeight)/2);tx=Math.min(mx,Math.max(-mx,tx));ty=Math.min(my,Math.max(-my,ty));};
  const apply=()=>{if(scale<=1.001){scale=Math.max(1,scale);if(scale===1){tx=0;ty=0;}}clamp();img.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;el.classList.toggle("zoomed",scale>1.01);};
  const setScale=(s,cx,cy)=>{s=Math.min(6,Math.max(1,s));if(cx!=null){const r=stage.getBoundingClientRect(),ox=cx-(r.left+r.width/2),oy=cy-(r.top+r.height/2),k=s/scale;tx=ox-(ox-tx)*k;ty=oy-(oy-ty)*k;}scale=s;apply();};
  const show=async i=>{
    idx=i;scale=1;tx=0;ty=0;apply();msg.hidden=true;
    count.textContent=items.length>1?(idx+1)+" / "+items.length:"";
    el.querySelector(".prev").hidden=el.querySelector(".next").hidden=items.length<2;
    const it=items[idx];img.src=it.data||it.thumb||"";
    if(!it.data&&it.id){
      try{const d=await fullOf(it);if(items[idx]===it)img.src=d;}
      catch(ex){if(items[idx]===it){msg.textContent=ex.message||"Image complète indisponible (hors-ligne ?)";msg.hidden=false;}}
    }
  };
  const go=d=>{if(items.length>1)show((idx+d+items.length)%items.length);};
  const close=()=>{document.removeEventListener("keydown",onKey,true);el.remove();document.body.classList.remove("ph-lock");if(prevFocus&&prevFocus.focus)try{prevFocus.focus();}catch(e){}};
  const onKey=e=>{if(!document.body.contains(el))return;if(e.key==="Escape"){e.stopPropagation();close();}else if(e.key==="+"||e.key==="=")setScale(scale*1.4);else if(e.key==="-")setScale(scale/1.4);else if(e.key==="0")setScale(1);else if(e.key==="ArrowLeft"&&scale<=1)go(-1);else if(e.key==="ArrowRight"&&scale<=1)go(1);};
  document.addEventListener("keydown",onKey,true);
  el.addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(!b)return;const v=b.dataset.v;if(v==="close")close();else if(v==="prev")go(-1);else if(v==="next")go(1);else if(v==="in")setScale(scale*1.5);else if(v==="out")setScale(scale/1.5);else if(v==="reset")setScale(1);});
  stage.addEventListener("wheel",e=>{e.preventDefault();setScale(scale*(e.deltaY<0?1.2:1/1.2),e.clientX,e.clientY);},{passive:false});
  stage.addEventListener("dblclick",e=>{e.preventDefault();scale>1.01?setScale(1):setScale(2.5,e.clientX,e.clientY);});
  stage.addEventListener("pointerdown",e=>{stage.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===2){const[a,b]=[...pts.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),s:scale};drag=null;swipe=null;}
    else if(pts.size===1){drag={x:e.clientX,y:e.clientY,tx,ty};swipe={x:e.clientX,y:e.clientY,t:Date.now()};
      const now=Date.now();if(now-lastTap<300&&e.pointerType==="touch"){scale>1.01?setScale(1):setScale(2.5,e.clientX,e.clientY);lastTap=0;}else lastTap=now;}});
  stage.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===2&&pinch){const[a,b]=[...pts.values()];setScale(pinch.s*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d,(a.x+b.x)/2,(a.y+b.y)/2);}
    else if(pts.size===1&&drag&&scale>1.01){tx=drag.tx+(e.clientX-drag.x);ty=drag.ty+(e.clientY-drag.y);apply();}});
  const up=e=>{
    if(swipe&&pts.size===1&&scale<=1.01){const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;if(Math.abs(dx)>70&&Math.abs(dy)<60&&Date.now()-swipe.t<700)go(dx<0?1:-1);}
    pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(!pts.size){drag=null;swipe=null;}};
  stage.addEventListener("pointerup",up);stage.addEventListener("pointercancel",up);
  img.addEventListener("load",apply);
  show(idx);el.querySelector('[data-v="close"]').focus();
}
window.phViewer=phViewer;

// ---------- Ouverture depuis les listes ----------
function itemsFor(kind,id){
  if(kind==="eq"){const e=(typeof parc!=="undefined"?parc:[]).find(x=>x.id===id);if(!e)return[];return e.photos&&e.photos.length?e.photos.map(p=>({id:p.id,thumb:p.thumb})):[{data:eqImage(e.designation)}];}
  const st=typeof crudState!=="undefined"?crudState[kind]:null;const it=st&&st.items.find(x=>x.id===id);
  return it&&it.photos?it.photos.map(p=>({id:p.id,thumb:p.thumb})):[];
}
document.addEventListener("click",ev=>{
  const t=ev.target;
  const open=t.closest&&t.closest("[data-ph-open]");
  if(open){ev.preventDefault();ev.stopPropagation();phViewer(itemsFor(open.dataset.phOpen,open.dataset.id),0);return;}
  // Photos déjà présentes dans l'application (inspections, tickets) : agrandissement avec zoom
  const gi=t.closest&&t.closest(".insp-gal img");
  if(gi){const all=[...gi.closest(".insp-gal").querySelectorAll("img")];ev.preventDefault();ev.stopPropagation();phViewer(all.map(i=>({data:i.src})),all.indexOf(gi));return;}
  const tk=t.closest&&t.closest(".tk-full img");
  if(tk){ev.preventDefault();ev.stopPropagation();phViewer([{data:tk.src}],0);}
},true);
})();
