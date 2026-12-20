// ACTI-FORAGE GMAO PRO V2.6.2 — Facturation : clients, tarifs, factures (brouillon -> émise -> payée), encaissements, impression.
// Réservé aux responsables et administrateurs. Aucun montant n'est inventé : les prix viennent uniquement de la grille de tarifs.
// Renseignez BL_COMPANY (adresse, NIF, RCCM, banque…) : ces mentions s'impriment sur la facture si elles sont remplies.
const BL_COMPANY={name:"ACTI-FORAGE SARL",address:"",phone:"",email:"",nif:"",rccm:"",bank:"",mentions:""};
// Plan de comptes des écritures exportées (valeurs SYSCOHADA usuelles) : à faire valider/adapter par votre comptable.
const BL_ACCOUNTS={clients:"411",sales:"706",vat:"4431",cash:"571",bank:"521",mobile:"521",saleJournal:"VT",cashJournal:"CA",bankJournal:"BQ"};
const BL_CURS=["GNF","USD","XOF","EUR"],BL_TVA=18,BL_KINDS=["Heures machine","Tonnage","Main-d'œuvre","Location","Autre"];
const BL_METHODS=["Espèces","Virement","Chèque","Mobile Money","Autre"],BL_MAX_LINES=80;
const BL_TAG={"Brouillon":"warn","Émise":"warn","Payée partielle":"warn","Payée":"good","Annulée":"bad"};
const blState={clients:[],rates:[],invoices:[],unsubs:[],error:"",tab:"invoices",view:null,draft:null,q:"",st:"",pay:[],payFor:""};

function blDb(){return window.ACTI_FIREBASE?.db;}
function blTs(){return firebase.firestore.FieldValue.serverTimestamp();}
function blEmail(){return window.ACTI_FIREBASE?.auth?.currentUser?.email||"";}
function blCan(){return currentRole==="admin"||currentRole==="manager";}
function blNum(v){const n=Number(String(v==null?"":v).replace(/\s/g,"").replace(",","."));return Number.isFinite(n)?n:0;}
function blDec(c){return c==="USD"||c==="EUR"?2:0;}
function blRound(n,c){const k=Math.pow(10,blDec(c));return Math.round((Number(n)||0)*k+1e-9)/k;}
function blR2(n){return Math.round((Number(n)||0)*100+1e-9)/100;}
function blMoney(n,c){return (Number(n)||0).toLocaleString("fr-FR",{minimumFractionDigits:0,maximumFractionDigits:blDec(c)})+" "+(c||"GNF");}
function blQty(n){return (Number(n)||0).toLocaleString("fr-FR",{maximumFractionDigits:2});}
function blIso(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function blToday(){return blIso(new Date());}
function blAddDays(iso,n){const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()+n);return blIso(d);}
function blFr(iso){const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(iso||"");return m?m[3]+"/"+m[2]+"/"+m[1]:"—";}
function blAudit(a,id,after,txt){try{Promise.resolve(appendAudit(a,"Facturation",id,null,after,txt)).catch(()=>{});}catch(e){}}
function blErr(ex){return ex&&ex.code==="permission-denied"?"Action refusée : droits insuffisants ou règles Firestore V2.6.0 non déployées.":(ex&&ex.message)||"Opération impossible.";}

// Totaux : arrondi par ligne puis sur les totaux, selon la devise (GNF/XOF entiers, USD/EUR 2 décimales).
function blTotals(lines,discount,rate,cur){
  const subtotal=blRound(lines.reduce((s,l)=>s+blRound(blNum(l.qty)*blNum(l.price),cur),0),cur);
  const disc=Math.min(blRound(blNum(discount),cur),subtotal),taxable=subtotal-disc;
  const taxAmount=blRound(taxable*blNum(rate)/100,cur);
  return {subtotal,discount:disc,taxAmount,total:blRound(taxable+taxAmount,cur)};
}
function blSumCur(list,fn){const m={};list.forEach(i=>{const c=i.currency||"GNF";m[c]=(m[c]||0)+fn(i);});const k=Object.keys(m).filter(c=>m[c]);return k.length?k.map(c=>blMoney(m[c],c)).join(" · "):"0 GNF";}

function startBilling(){
  stopBilling();const db=blDb();if(!db||!blCan())return;
  const sub=(q,key)=>blState.unsubs.push(q.onSnapshot(s=>{blState[key]=s.docs.map(d=>({id:d.id,...d.data()}));blState.error="";blOnData();},
    e=>{console.error("billing",key,e);blState.error=e.code==="permission-denied"?"Accès refusé : déployez les règles Firestore V2.6.0.":(e.message||"Lecture impossible.");blOnData();}));
  sub(db.collection("billingClients"),"clients");sub(db.collection("billingRates"),"rates");
  sub(db.collection("invoices").orderBy("createdAt","desc").limit(300),"invoices");
}
function stopBilling(){
  blState.unsubs.forEach(u=>{try{u&&u();}catch(e){}});
  Object.assign(blState,{clients:[],rates:[],invoices:[],unsubs:[],error:"",tab:"invoices",view:null,draft:null,q:"",st:"",pay:[],payFor:""});
}
function blOnData(){if(currentPage==="billing"&&!blState.draft&&!document.querySelector(".modal-back"))renderBilling();}

// ---------- Fenêtre modale ----------
function blModal(title,html,submit,okLabel,onOpen){
  const back=document.createElement("div");back.className="modal-back";
  back.innerHTML=`<form class="modal" novalidate><h3>${title}</h3><div class="form-grid">${html}</div><p class="form-error"></p><div class="modal-actions"><button type="button" class="action ghost" data-bl-cancel>Annuler</button><button class="action" type="submit">${okLabel||"Enregistrer"}</button></div></form>`;
  document.body.appendChild(back);
  const form=back.querySelector("form"),err=back.querySelector(".form-error");
  back.addEventListener("click",e=>{if(e.target===back||e.target.closest("[data-bl-cancel]"))back.remove();});
  form.addEventListener("submit",async e=>{
    e.preventDefault();const b=form.querySelector("[type=submit]");b.disabled=true;err.textContent="";
    try{await submit(Object.fromEntries(new FormData(form).entries()),form);back.remove();if(currentPage==="billing")renderBilling();}
    catch(ex){console.error(ex);err.textContent=blErr(ex);b.disabled=false;}
  });
  if(onOpen)onOpen(form);return back;
}

// ---------- Page principale ----------
function renderBilling(){
  if(!blCan()){content.innerHTML='<p class="empty">Accès réservé aux responsables et administrateurs.</p>';return;}
  if(blState.draft){blDrawDraft();return;}
  const v=blState.view&&blState.invoices.find(i=>i.id===blState.view);
  if(v){blDrawInvoice(v);return;}
  blState.view=null;
  const inv=blState.invoices.filter(i=>i.status!=="Annulée"),month=blToday().slice(0,7);
  const issued=inv.filter(i=>i.status!=="Brouillon"),open=issued.filter(i=>i.status!=="Payée");
  const tabs=[["invoices","Factures"],["receivables","Créances"],["clients","Clients"],["rates","Tarifs"]].map(([k,l])=>`<button type="button" class="action${blState.tab===k?"":" ghost"}" data-bl-tab="${k}">${l}</button>`).join(" ");
  content.innerHTML=`<div class="panel-head"><div><h2>Facturation</h2><small>Clients, grille tarifaire, factures et encaissements.</small></div><div class="bl-actions"><button type="button" class="action ghost" data-bl-export>⇩ Export CSV</button> <button type="button" class="action ghost" data-bl-acct>⇩ Export comptable</button> <button type="button" class="action" data-bl-new>+ Nouvelle facture</button></div></div>
  ${blState.error?`<p class="form-error">${esc(blState.error)}</p>`:""}
  <div class="kpis report-kpis bl-kpis"><div class="kpi navy"><label>Facturé ce mois</label><strong>${esc(blSumCur(issued.filter(i=>(i.date||"").startsWith(month)),i=>i.total||0))}</strong><small>factures émises</small></div>
  <div class="kpi green"><label>Encaissé</label><strong>${esc(blSumCur(issued,i=>i.paid||0))}</strong><small>cumul des paiements</small></div>
  <div class="kpi orange"><label>Reste à encaisser</label><strong>${esc(blSumCur(open,i=>(i.total||0)-(i.paid||0)))}</strong><small>${open.length} facture(s)</small></div>
  <div class="kpi navy"><label>Brouillons</label><strong>${inv.filter(i=>i.status==="Brouillon").length}</strong><small>à finaliser</small></div></div>
  <div class="toolbar">${tabs}</div><div id="bl-body"></div>`;
  blDrawBody();
}
function blDrawBody(){
  const b=document.getElementById("bl-body");if(!b)return;
  if(blState.tab==="clients")b.innerHTML=blClientsHtml();
  else if(blState.tab==="receivables")b.innerHTML=blReceivablesHtml();
  else if(blState.tab==="rates")b.innerHTML=blRatesHtml();
  else{b.innerHTML=`<div class="toolbar"><input class="search" id="bl-q" placeholder="Rechercher (n°, client)…" value="${esc(blState.q)}"><select id="bl-st" class="search"><option value="">Tous les statuts</option>${["Brouillon","Émise","Payée partielle","Payée","Annulée"].map(s=>`<option${blState.st===s?" selected":""}>${s}</option>`).join("")}</select></div><div class="table-wrap"><table><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Total</th><th>Encaissé</th><th>Reste</th><th>Statut</th></tr></thead><tbody id="bl-rows"></tbody></table></div>`;blDrawRows();}
}
function blDrawRows(){
  const t=document.getElementById("bl-rows");if(!t)return;
  const q=blState.q.toLowerCase(),rows=blState.invoices.filter(i=>(!blState.st||i.status===blState.st)&&(!q||[i.number,i.clientName].join(" ").toLowerCase().includes(q)));
  t.innerHTML=rows.map(i=>{const c=i.currency||"GNF",rest=i.status==="Annulée"||i.status==="Brouillon"?0:(i.total||0)-(i.paid||0);
    return `<tr class="bl-row" data-bl-open="${esc(i.id)}"><td><b>${esc(i.number||"Brouillon")}</b></td><td>${blFr(i.date)}</td><td>${esc(i.clientName)}</td><td>${blMoney(i.total,c)}</td><td>${blMoney(i.paid,c)}</td><td>${blMoney(rest,c)}</td><td><span class="tag ${BL_TAG[i.status]||""}">${esc(i.status)}</span></td></tr>`;}).join("")||'<tr><td colspan="7" class="empty">Aucune facture. Créez d\'abord un client et vos tarifs, puis « Nouvelle facture ».</td></tr>';
}
function blClientsHtml(){
  const rows=blState.clients.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(c=>`<tr><td><b>${esc(c.name)}</b>${c.active===false?' <span class="tag bad">Inactif</span>':""}</td><td>${esc(c.contact||"—")}<br><small>${esc([c.phone,c.email].filter(Boolean).join(" · "))}</small></td><td>${esc(c.currency||"GNF")}</td><td>${(c.machines||[]).length} machine(s)<br><small>${esc((c.machines||[]).slice(0,6).join(", "))}${(c.machines||[]).length>6?"…":""}</small></td><td><button type="button" class="action ghost" data-bl-client-edit="${esc(c.id)}">Modifier</button></td></tr>`).join("")||'<tr><td colspan="5" class="empty">Aucun client.</td></tr>';
  return `<div class="toolbar"><button type="button" class="action" data-bl-client-add>+ Nouveau client</button></div><div class="table-wrap"><table><thead><tr><th>Client</th><th>Contact</th><th>Devise</th><th>Machines affectées</th><th></th></tr></thead><tbody>${rows}</tbody></table></div><p class="audit-note">Les relevés (heures, tonnage, coûts) ne sont facturés que pour les machines affectées au client.</p>`;
}
function blRatesHtml(){
  const rows=blState.rates.slice().sort((a,b)=>String(a.kind+a.label).localeCompare(b.kind+b.label)).map(r=>`<tr><td><b>${esc(r.label)}</b>${r.active===false?' <span class="tag bad">Inactif</span>':""}</td><td>${esc(r.kind)}</td><td>${esc(r.machine||r.machineType||"Général")}</td><td>${blMoney(r.price,r.currency)} / ${esc(r.unit||"")}</td><td><button type="button" class="action ghost" data-bl-rate-edit="${esc(r.id)}">Modifier</button></td></tr>`).join("")||'<tr><td colspan="5" class="empty">Aucun tarif : sans grille, les lignes générées auront un prix à 0 à compléter à la main.</td></tr>';
  return `<div class="toolbar"><button type="button" class="action" data-bl-rate-add>+ Nouveau tarif</button></div><div class="table-wrap"><table><thead><tr><th>Libellé</th><th>Nature</th><th>Portée</th><th>Prix</th><th></th></tr></thead><tbody>${rows}</tbody></table></div><p class="audit-note">Priorité d'application : tarif de la machine, puis du type d'engin, puis tarif général — dans la devise de la facture. Le tonnage utilise le tarif général.</p>`;
}

// ---------- Créances (balance âgée) ----------
function blDaysLate(inv,today){
  const ref=(inv.dueDate||inv.date||"").slice(0,10);if(!ref)return 0;
  return Math.floor((new Date(today+"T12:00:00")-new Date(ref+"T12:00:00"))/86400000);
}
// Une ligne par client et par devise ; tranches selon le retard par rapport à l'échéance.
function blReceivables(invoices,today){
  const rows={};
  invoices.forEach(i=>{
    if(!["Émise","Payée partielle"].includes(i.status))return;
    const c=i.currency||"GNF",rest=blRound((i.total||0)-(i.paid||0),c);if(!(rest>0))return;
    const k=(i.clientId||i.clientName)+"|"+c,r=rows[k]||(rows[k]={client:i.clientName,cur:c,n:0,total:0,notDue:0,b1:0,b2:0,b3:0,b4:0});
    const d=blDaysLate(i,today);r.n++;r.total+=rest;
    if(d<=0)r.notDue+=rest;else if(d<=30)r.b1+=rest;else if(d<=60)r.b2+=rest;else if(d<=90)r.b3+=rest;else r.b4+=rest;
  });
  return Object.values(rows).sort((a,b)=>a.cur.localeCompare(b.cur)||b.total-a.total);
}
function blReceivablesHtml(){
  const rows=blReceivables(blState.invoices,blToday()),cols=["notDue","b1","b2","b3","b4"];
  const body=[];let cur="",tot=null;
  const flush=()=>{if(tot)body.push(`<tr class="bl-sum"><td><b>Total ${esc(cur)}</b></td><td>${tot.n}</td>${["total",...cols].map(k=>`<td class="num"><b>${blMoney(tot[k],cur)}</b></td>`).join("")}</tr>`);};
  rows.forEach(r=>{if(r.cur!==cur){flush();cur=r.cur;tot={n:0,total:0,notDue:0,b1:0,b2:0,b3:0,b4:0};}
    ["n","total",...cols].forEach(k=>tot[k]+=r[k]);
    body.push(`<tr><td><b>${esc(r.client)}</b></td><td>${r.n}</td>${["total",...cols].map(k=>`<td class="num${k==="b4"&&r[k]?" bl-late":""}">${r[k]?blMoney(r[k],r.cur):"—"}</td>`).join("")}</tr>`);});
  flush();
  return `<div class="toolbar"><button type="button" class="action ghost" data-bl-recv-export>⇩ Export CSV</button></div><div class="table-wrap"><table><thead><tr><th>Client</th><th>Factures</th><th>Reste dû</th><th>Non échu</th><th>1-30 j</th><th>31-60 j</th><th>61-90 j</th><th>&gt; 90 j</th></tr></thead><tbody>${body.join("")||'<tr><td colspan="8" class="empty">Aucune créance en cours.</td></tr>'}</tbody></table></div><p class="audit-note">Retard calculé à partir de l'échéance de chaque facture émise (ou de sa date si aucune échéance). Les factures annulées, brouillons et soldées sont exclus.</p>`;
}
function blReceivablesCsv(){
  const rows=blReceivables(blState.invoices,blToday());
  blDownload("creances-"+blToday()+".csv",[["Client","Devise","Factures","Reste dû","Non échu","1-30 j","31-60 j","61-90 j","> 90 j"],...rows.map(r=>[r.client,r.cur,r.n,r.total,r.notDue,r.b1,r.b2,r.b3,r.b4])]);
}

// ---------- Écritures comptables (partie double) ----------
function blPayAccount(m){return m==="Espèces"?{a:BL_ACCOUNTS.cash,j:BL_ACCOUNTS.cashJournal}:{a:m==="Mobile Money"?BL_ACCOUNTS.mobile:BL_ACCOUNTS.bank,j:BL_ACCOUNTS.bankJournal};}
function blDateOf(v){if(!v)return "";if(typeof v==="string")return v.slice(0,10);const d=v.toDate?v.toDate():new Date(v);return isNaN(d)?"":blIso(d);}
// Vente : débit 411 (TTC) / crédit 706 (HT net de remise) et 4431 (TVA). Annulation : écriture inverse à la date d'annulation.
// Encaissement : débit trésorerie / crédit 411. Aucune conversion de devise : chaque ligne porte sa devise.
function blEntries(invoices,payments,from,to){
  const rows=[],A=BL_ACCOUNTS;
  const sale=(date,inv,sign,lib)=>{const c=inv.currency||"GNF",ht=blRound((inv.subtotal||0)-(inv.discount||0),c),tva=inv.taxAmount||0,ttc=inv.total||0,L=lib+" "+inv.number+" — "+inv.clientName;
    const row=(acc,debit,credit)=>rows.push([date,A.saleJournal,inv.number,acc,L,sign>0?debit:credit,sign>0?credit:debit,c]);
    row(A.clients,ttc,0);if(ht)row(A.sales,0,ht);if(tva)row(A.vat,0,tva);};
  invoices.filter(i=>i.status!=="Brouillon"&&i.number).forEach(i=>{sale(i.date,i,1,"Facture");
    if(i.status==="Annulée")sale(blDateOf(i.voidedAt)||i.date,i,-1,"Annulation");});
  payments.forEach(p=>{const t=blPayAccount(p.method),c=(invoices.find(i=>i.number===p.invoiceNumber)||{}).currency||"GNF",L="Encaissement "+p.invoiceNumber+(p.reference?" — "+p.reference:"");
    rows.push([p.date,t.j,p.invoiceNumber,t.a,L,p.amount,0,c]);rows.push([p.date,t.j,p.invoiceNumber,A.clients,L,0,p.amount,c]);});
  return rows.filter(r=>(!from||r[0]>=from)&&(!to||r[0]<=to)).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))||String(a[2]).localeCompare(String(b[2])));
}

// ---------- Export comptable : journal des ventes + encaissements sur une période ----------
function blAcctModal(){
  const t=blToday();
  blModal("Export comptable",`<label>Du<input name="from" type="date" required value="${t.slice(0,8)}01"></label><label>Au<input name="to" type="date" required value="${t}"></label><p class="wide audit-note">Trois fichiers CSV (séparateur « ; », UTF-8) : le journal des ventes (annulées incluses et signalées), les encaissements et les écritures comptables en partie double (comptes définis dans BL_ACCOUNTS, à valider avec votre comptable).</p>`,
  async d=>{
    if(!d.from||!d.to||d.from>d.to)throw Error("Période invalide.");
    if(!navigator.onLine)throw Error("Connexion requise pour lire les données de la période.");
    const db=blDb(),T=firebase.firestore.Timestamp,end=new Date(blAddDays(d.to,1)+"T00:00:00");
    const [si,sp,sv]=await Promise.all([db.collection("invoices").where("date",">=",d.from).where("date","<=",d.to).get(),db.collection("invoicePayments").where("date",">=",d.from).where("date","<=",d.to).get(),
      db.collection("invoices").where("voidedAt",">=",T.fromDate(new Date(d.from+"T00:00:00"))).where("voidedAt","<",T.fromDate(end)).get()]);
    const byId={};[...si.docs,...sv.docs].forEach(x=>{byId[x.id]={id:x.id,...x.data()};});
    const pay=sp.docs.map(x=>x.data()).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    // devise d'un paiement = devise de sa facture (peut être hors période) : on charge les factures manquantes.
    await Promise.all([...new Set(pay.map(p=>p.invoiceId))].filter(id=>id&&!byId[id]).map(async id=>{const x=await db.collection("invoices").doc(id).get();if(x.exists)byId[id]={id,...x.data()};}));
    const all=Object.values(byId).filter(i=>i.status!=="Brouillon"),inv=all.filter(i=>i.date>=d.from&&i.date<=d.to).sort((a,b)=>String(a.number||"").localeCompare(String(b.number||"")));
    const ent=blEntries(all,pay,d.from,d.to);
    if(!inv.length&&!pay.length&&!ent.length)throw Error("Aucune écriture sur cette période.");
    const sfx=d.from+"_"+d.to;
    blDownload("journal-ventes-"+sfx+".csv",[["Date","N° pièce","Client","NIF client","Devise","Total HT","Remise","TVA","Total TTC","Statut"],...inv.map(i=>[i.date,i.number,i.clientName,i.clientTaxId||"",i.currency,i.subtotal,i.discount,i.taxAmount,i.total,i.status])]);
    setTimeout(()=>blDownload("encaissements-"+sfx+".csv",[["Date","N° facture","Montant","Mode","Référence","Saisi par"],...pay.map(p=>[p.date,p.invoiceNumber,p.amount,p.method,p.reference||"",p.createdBy||""])]),500);
    setTimeout(()=>blDownload("ecritures-comptables-"+sfx+".csv",[["Date","Journal","N° pièce","Compte","Libellé","Débit","Crédit","Devise"],...ent]),1000);
    blAudit("MODIFICATION","Export comptable",{from:d.from,to:d.to,factures:inv.length,paiements:pay.length},"Export comptable "+d.from+" au "+d.to);
    notify(inv.length+" facture(s), "+pay.length+" paiement(s) et "+ent.length+" écriture(s) exportés.");
  },"Exporter");
}

// ---------- Clients et tarifs ----------
function blClientModal(id){
  const c=blState.clients.find(x=>x.id===id)||{},mach=new Set(c.machines||[]);
  blModal(id?"Modifier le client":"Nouveau client",`<label class="wide">Nom / raison sociale *<input name="name" maxlength="120" required value="${esc(c.name||"")}"></label><label>Contact<input name="contact" maxlength="100" value="${esc(c.contact||"")}"></label><label>Téléphone<input name="phone" maxlength="40" value="${esc(c.phone||"")}"></label><label>E-mail<input name="email" type="email" maxlength="100" value="${esc(c.email||"")}"></label><label>NIF / n° fiscal<input name="taxId" maxlength="40" value="${esc(c.taxId||"")}"></label><label class="wide">Adresse<input name="address" maxlength="200" value="${esc(c.address||"")}"></label><label>Devise par défaut<select name="currency">${BL_CURS.map(x=>`<option${(c.currency||"GNF")===x?" selected":""}>${x}</option>`).join("")}</select></label><label>Délai de paiement (jours)<input name="terms" type="number" min="0" max="365" value="${esc(c.terms==null?30:c.terms)}"></label><label class="wide">Machines affectées (Ctrl/⌘ pour plusieurs)<select name="machines" multiple size="8">${(typeof parc!=="undefined"?parc:[]).map(e=>`<option value="${esc(e.code)}"${mach.has(e.code)?" selected":""}>${esc(e.code)} — ${esc(e.designation||"")}</option>`).join("")}</select></label>${id?`<label>Statut<select name="active"><option value="1"${c.active===false?"":" selected"}>Actif</option><option value="0"${c.active===false?" selected":""}>Inactif</option></select></label>`:""}`,
  async(d,form)=>{
    const name=(d.name||"").trim();if(!name)throw Error("Le nom est obligatoire.");
    const doc={name,contact:(d.contact||"").trim(),phone:(d.phone||"").trim(),email:(d.email||"").trim(),taxId:(d.taxId||"").trim(),address:(d.address||"").trim(),currency:BL_CURS.includes(d.currency)?d.currency:"GNF",terms:Math.max(0,Math.min(365,Math.round(blNum(d.terms)))),machines:[...form.querySelector("[name=machines]").selectedOptions].map(o=>o.value),active:id?d.active!=="0":true};
    const db=blDb();
    if(id){await db.collection("billingClients").doc(id).update(doc);blAudit("MODIFICATION",id,doc,"Client modifié : "+name);}
    else{const r=await db.collection("billingClients").add({...doc,createdAt:blTs(),createdBy:blEmail()});blAudit("CRÉATION",r.id,doc,"Client créé : "+name);window.dispatchEvent(new CustomEvent("qc:created",{detail:{kind:"client",value:r.id,label:name}}));}
    notify("Client enregistré.");
  });
}
function blRateModal(id){
  const r=blState.rates.find(x=>x.id===id)||{};
  blModal(id?"Modifier le tarif":"Nouveau tarif",`<label class="wide">Libellé *<input name="label" maxlength="120" required value="${esc(r.label||"")}"></label><label>Nature<select name="kind">${BL_KINDS.map(k=>`<option${r.kind===k?" selected":""}>${esc(k)}</option>`).join("")}</select></label><label>Unité<input name="unit" maxlength="20" placeholder="h, t, jour, mois…" value="${esc(r.unit||"h")}"></label><label>Prix unitaire *<input name="price" type="number" min="0" step="any" required value="${esc(r.price==null?"":r.price)}"></label><label>Devise<select name="currency">${BL_CURS.map(x=>`<option${(r.currency||"GNF")===x?" selected":""}>${x}</option>`).join("")}</select></label><label>Machine précise (optionnel)<select name="machine"><option value="">—</option>${(typeof parc!=="undefined"?parc:[]).map(e=>`<option value="${esc(e.code)}"${r.machine===e.code?" selected":""}>${esc(e.code)}</option>`).join("")}</select></label><label>Ou type d'engin (optionnel)<select name="machineType" data-qc-list="eqTypes"><option value="">—</option>${(typeof EQ_TYPES!=="undefined"?EQ_TYPES:[]).map(t=>`<option${r.machineType===t?" selected":""}>${esc(t)}</option>`).join("")}</select></label>${id?`<label>Statut<select name="active"><option value="1"${r.active===false?"":" selected"}>Actif</option><option value="0"${r.active===false?" selected":""}>Inactif</option></select></label>`:""}`,
  async d=>{
    const label=(d.label||"").trim(),price=blNum(d.price);if(!label||!(price>=0)||d.price==="")throw Error("Vérifiez le libellé et le prix.");
    const doc={label,kind:BL_KINDS.includes(d.kind)?d.kind:"Autre",unit:(d.unit||"").trim().slice(0,20),price,currency:BL_CURS.includes(d.currency)?d.currency:"GNF",machine:d.machine||"",machineType:d.machine?"":(d.machineType||""),active:id?d.active!=="0":true};
    const db=blDb();
    if(id){await db.collection("billingRates").doc(id).update(doc);blAudit("MODIFICATION",id,doc,"Tarif modifié : "+label);}
    else{const x=await db.collection("billingRates").add(doc);blAudit("CRÉATION",x.id,doc,"Tarif créé : "+label);}
    notify("Tarif enregistré.");
  });
}
function blRate(kind,code,type,cur){
  const r=blState.rates.filter(x=>x.active!==false&&x.kind===kind&&x.currency===cur);
  return r.find(x=>x.machine&&x.machine===code)||r.find(x=>!x.machine&&x.machineType&&x.machineType===type)||r.find(x=>!x.machine&&!x.machineType)||null;
}

// ---------- Nouvelle facture : génération des lignes depuis les relevés ----------
function blOverlap(clientId,src,from,to){
  const kinds=[["hours",src.hours],["tonnage",src.tonnage],["maintenance",src.maintenance]];
  for(const inv of blState.invoices){
    if(inv.clientId!==clientId||inv.status==="Annulée")continue;
    for(const p of inv.periods||[]){if(kinds.some(k=>k[1]&&k[0]===p.kind)&&p.from<=to&&p.to>=from)return {inv,kind:p.kind};}
  }
  return null;
}
async function blGenerate(client,cur,from,to,src,markup){
  const db=blDb(),ms=new Set(client.machines||[]),lines=[],periods=[],typeOf=c=>((typeof parc!=="undefined"?parc:[]).find(e=>e.code===c)||{}).designation||"";
  if(src.hours){
    const s=await db.collection("productionLogs").where("logDate",">=",from).where("logDate","<=",to).limit(3000).get(),by={};
    s.docs.forEach(d=>{const x=d.data();if(x.voided||!ms.has(x.machine))return;by[x.machine]=(by[x.machine]||0)+blNum(x.operatingHours);});
    Object.keys(by).sort().forEach(m=>{const r=blRate("Heures machine",m,typeOf(m),cur);lines.push({desc:`Heures de marche — ${m}${typeOf(m)?" ("+typeOf(m)+")":""} · ${blFr(from)} au ${blFr(to)}`,qty:blR2(by[m]),unit:"h",price:r?r.price:0,kind:"Heures machine"});});
    periods.push({kind:"hours",from,to});
  }
  if(src.tonnage){
    const s=await db.collection("haulCycles").where("tripDate",">=",from).where("tripDate","<=",to).limit(3000).get(),by={};
    s.docs.forEach(d=>{const x=d.data();if(x.voided||!ms.has(x.truckCode))return;const k=x.destination||"Non renseigné";by[k]=(by[k]||0)+blNum(x.payloadTonnes);});
    const r=blRate("Tonnage","","",cur);
    Object.keys(by).sort().forEach(k=>lines.push({desc:`Transport de matériaux — ${k} · ${blFr(from)} au ${blFr(to)}`,qty:blR2(by[k]),unit:"t",price:r?r.price:0,kind:"Tonnage"}));
    periods.push({kind:"tonnage",from,to});
  }
  if(src.maintenance){
    if(cur!=="GNF")throw Error("Les coûts de maintenance sont enregistrés en GNF : facturez-les dans une facture en GNF.");
    const s=await db.collection("maintenanceCosts").where("date",">=",from).where("date","<=",to).limit(3000).get(),by={};
    s.docs.forEach(d=>{const x=d.data();if(!ms.has(x.machine))return;const k=x.machine+"|"+(x.category||"Autre");by[k]=(by[k]||0)+blNum(x.amount);});
    Object.keys(by).sort().forEach(k=>{const [m,cat]=k.split("|");lines.push({desc:`Maintenance — ${m} · ${cat} · ${blFr(from)} au ${blFr(to)}`,qty:1,unit:"forfait",price:blRound(by[k]*(1+blNum(markup)/100),cur),kind:"Autre"});});
    periods.push({kind:"maintenance",from,to});
  }
  if(lines.length>BL_MAX_LINES)throw Error("Trop de lignes ("+lines.length+") : réduisez la période (max "+BL_MAX_LINES+").");
  return {lines,periods};
}
function blNewModal(){
  const act=blState.clients.filter(c=>c.active!==false);
  if(!act.length){notify("Créez d'abord un client (onglet Clients).");blState.tab="clients";renderBilling();return;}
  const first=act[0],t=blToday(),m0=t.slice(0,8)+"01";
  blModal("Nouvelle facture",`<label class="wide">Client *<select name="clientId">${act.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></label><label>Devise<select name="currency">${BL_CURS.map(x=>`<option${(first.currency||"GNF")===x?" selected":""}>${x}</option>`).join("")}</select></label><label>Date de facture<input name="date" type="date" required value="${t}"></label><label>Période du<input name="from" type="date" value="${m0}"></label><label>au<input name="to" type="date" value="${t}"></label><label class="wide">Générer les lignes depuis les relevés (laisser vide pour une facture libre)</label><label><span><input type="checkbox" name="src_hours" value="1"> Heures de marche</span></label><label><span><input type="checkbox" name="src_tonnage" value="1"> Tonnage transporté</span></label><label><span><input type="checkbox" name="src_maintenance" value="1"> Coûts de maintenance (GNF)</span></label><label>Majoration maintenance (%)<input name="markup" type="number" min="0" step="any" value="0"></label><label>TVA (%)<input name="tax" type="number" min="0" max="100" step="any" value="${BL_TVA}"></label>`,
  async d=>{
    const client=blState.clients.find(c=>c.id===d.clientId);if(!client)throw Error("Client introuvable.");
    if(!navigator.onLine)throw Error("Connexion requise pour lire les relevés et créer la facture.");
    const cur=BL_CURS.includes(d.currency)?d.currency:"GNF",src={hours:!!d.src_hours,tonnage:!!d.src_tonnage,maintenance:!!d.src_maintenance},any=src.hours||src.tonnage||src.maintenance;
    let lines=[{desc:"",qty:1,unit:"",price:0,kind:"Autre"}],periods=[];
    if(any){
      if(!d.from||!d.to||d.from>d.to)throw Error("Période invalide.");
      const o=blOverlap(client.id,src,d.from,d.to);
      if(o)throw Error(`Période déjà couverte par ${o.inv.number||"un brouillon"} (${o.kind}). Annulez ou modifiez cette facture d'abord.`);
      const g=await blGenerate(client,cur,d.from,d.to,src,d.markup);
      if(!g.lines.length)throw Error("Aucun relevé facturable sur cette période pour les machines de ce client (vérifiez l'affectation des machines).");
      lines=g.lines;periods=g.periods;
    }
    const doc={clientId:client.id,clientName:client.name,clientAddress:client.address||"",clientTaxId:client.taxId||"",currency:cur,date:d.date||t,dueDate:blAddDays(d.date||t,client.terms==null?30:client.terms),lines,periods,notes:"",discount:0,taxRate:blNum(d.tax),paid:0};
    const tot=blTotals(lines,0,doc.taxRate,cur);Object.assign(doc,tot);
    const r=await blDb().collection("invoices").add({...doc,status:"Brouillon",createdAt:blTs(),createdBy:blEmail()});
    blAudit("CRÉATION",r.id,{client:client.name,total:doc.total,currency:cur},"Brouillon de facture créé pour "+client.name);
    blState.draft={id:r.id,...doc};setTimeout(renderBilling,0);
    const z=lines.filter(l=>!l.price).length;if(z)notify(z+" ligne(s) sans tarif : complétez les prix avant d'émettre.");
  },"Créer le brouillon",form=>{
    form.querySelector("[name=clientId]").addEventListener("change",e=>{const c=blState.clients.find(x=>x.id===e.target.value);if(c&&c.currency)form.querySelector("[name=currency]").value=c.currency;});
  });
}

// ---------- Éditeur de brouillon ----------
function blDrawDraft(){
  const d=blState.draft;
  content.innerHTML=`<div class="panel-head"><div><h2>Brouillon · ${esc(d.clientName)}</h2><small>Devise ${esc(d.currency)} — le numéro officiel est attribué à l'émission.</small></div><button type="button" class="action ghost" data-bl-back>← Retour</button></div>
  <section class="panel"><div class="form-grid"><label>Date<input type="date" data-bl-h="date" value="${esc(d.date)}"></label><label>Échéance<input type="date" data-bl-h="dueDate" value="${esc(d.dueDate||"")}"></label><label>TVA (%)<input type="number" min="0" max="100" step="any" data-bl-h="taxRate" value="${esc(d.taxRate)}"></label><label>Remise (montant)<input type="number" min="0" step="any" data-bl-h="discount" value="${esc(d.discount||0)}"></label></div>
  <div class="table-wrap bl-lines"><table><thead><tr><th>Désignation</th><th>Qté</th><th>Unité</th><th>Prix unitaire</th><th>Montant</th><th></th></tr></thead><tbody id="bl-lines"></tbody></table></div>
  <div class="toolbar"><button type="button" class="action ghost" data-bl-addline>+ Ajouter une ligne</button></div>
  <label class="bl-notes">Notes / conditions<textarea data-bl-h="notes" rows="3" maxlength="1000">${esc(d.notes||"")}</textarea></label>
  <div class="bl-tot" id="bl-tot"></div>
  <div class="modal-actions"><button type="button" class="action ghost" data-bl-deldraft>Supprimer le brouillon</button><button type="button" class="action ghost" data-bl-save>Enregistrer</button><button type="button" class="action" data-bl-issue>Émettre la facture</button></div><p class="form-error" id="bl-err"></p></section>`;
  blDrawLines();
}
function blDrawLines(){
  const d=blState.draft,t=document.getElementById("bl-lines");if(!t)return;
  t.innerHTML=d.lines.map((l,i)=>`<tr><td><input data-bl-line="${i}" data-f="desc" maxlength="200" value="${esc(l.desc)}"></td><td><input data-bl-line="${i}" data-f="qty" type="number" min="0" step="any" value="${esc(l.qty)}"></td><td><input data-bl-line="${i}" data-f="unit" maxlength="20" value="${esc(l.unit||"")}"></td><td><input data-bl-line="${i}" data-f="price" type="number" min="0" step="any" value="${esc(l.price)}"></td><td class="num" id="bl-amt-${i}">${blMoney(blRound(blNum(l.qty)*blNum(l.price),d.currency),d.currency)}</td><td><button type="button" class="action ghost" data-bl-delline="${i}" aria-label="Supprimer la ligne">✕</button></td></tr>`).join("");
  blDrawTotals();
}
function blDrawTotals(){
  const d=blState.draft,t=blTotals(d.lines,d.discount,d.taxRate,d.currency),c=d.currency,el=document.getElementById("bl-tot");
  if(el)el.innerHTML=`<div>Sous-total HT <b>${blMoney(t.subtotal,c)}</b></div>${t.discount?`<div>Remise <b>− ${blMoney(t.discount,c)}</b></div>`:""}<div>TVA ${blQty(d.taxRate)} % <b>${blMoney(t.taxAmount,c)}</b></div><div class="bl-grand">Total TTC <b>${blMoney(t.total,c)}</b></div>`;
}
function blDocFromDraft(d){
  const t=blTotals(d.lines,d.discount,d.taxRate,d.currency);
  return {clientId:d.clientId,clientName:d.clientName,clientAddress:d.clientAddress||"",clientTaxId:d.clientTaxId||"",currency:d.currency,date:d.date,dueDate:d.dueDate||"",
    lines:d.lines.map(l=>({desc:String(l.desc||"").trim().slice(0,200),qty:blNum(l.qty),unit:String(l.unit||"").trim().slice(0,20),price:blNum(l.price),kind:l.kind||"Autre"})),
    periods:d.periods||[],notes:String(d.notes||"").slice(0,1000),subtotal:t.subtotal,discount:t.discount,taxRate:blNum(d.taxRate),taxAmount:t.taxAmount,total:t.total,paid:0};
}
function blCheckDraft(d){
  if(!d.date)return "La date est obligatoire.";
  if(!d.lines.length)return "Ajoutez au moins une ligne.";
  if(d.lines.length>BL_MAX_LINES)return "Maximum "+BL_MAX_LINES+" lignes.";
  if(d.lines.some(l=>!String(l.desc||"").trim()))return "Chaque ligne doit avoir une désignation.";
  if(d.lines.some(l=>!(blNum(l.qty)>0)))return "Chaque quantité doit être supérieure à 0.";
  if(!(blNum(d.taxRate)>=0&&blNum(d.taxRate)<=100))return "TVA invalide.";
  return "";
}
async function blSaveDraft(issue){
  const d=blState.draft,err=document.getElementById("bl-err"),db=blDb();err.textContent="";
  const m=blCheckDraft(d);if(m){err.textContent=m;return;}
  const doc=blDocFromDraft(d);
  if(doc.discount>doc.subtotal){err.textContent="La remise dépasse le sous-total.";return;}
  try{
    if(!issue){
      await db.collection("invoices").doc(d.id).update({...doc,status:"Brouillon",updatedAt:blTs(),updatedBy:blEmail()});
      blAudit("MODIFICATION",d.id,{total:doc.total},"Brouillon de facture enregistré");notify("Brouillon enregistré.");return;
    }
    if(!navigator.onLine){err.textContent="Connexion requise pour attribuer le numéro officiel.";return;}
    const zero=doc.lines.filter(l=>!l.price).length;
    if(zero&&!confirm(zero+" ligne(s) à prix 0. Émettre quand même ?"))return;
    if(!confirm("Émettre la facture ? Les montants seront figés et ne pourront plus être modifiés."))return;
    const cref=db.collection("counters").doc("invoices"),iref=db.collection("invoices").doc(d.id);let number="";
    await db.runTransaction(async tx=>{
      const s=await tx.get(cref),n=(s.exists?(s.data().n||0):0)+1;number=`FAC-${doc.date.slice(0,4)}-${String(n).padStart(4,"0")}`;
      tx.set(cref,{n});tx.update(iref,{...doc,status:"Émise",number,issuedAt:blTs(),updatedAt:blTs(),updatedBy:blEmail()});
    });
    blAudit("CRÉATION",number,{client:doc.clientName,total:doc.total,currency:doc.currency},"Facture émise : "+number);
    notify("Facture "+number+" émise.");blState.draft=null;blState.view=d.id;renderBilling();
  }catch(ex){console.error(ex);err.textContent=blErr(ex);}
}
async function blDeleteDraft(){
  const d=blState.draft;if(!confirm("Supprimer définitivement ce brouillon ?"))return;
  try{await blDb().collection("invoices").doc(d.id).delete();blAudit("SUPPRESSION",d.id,null,"Brouillon de facture supprimé");blState.draft=null;renderBilling();notify("Brouillon supprimé.");}
  catch(ex){document.getElementById("bl-err").textContent=blErr(ex);}
}

// ---------- Facture émise : consultation, impression, paiements, annulation ----------
function blInvoiceHtml(inv){
  const c=inv.currency||"GNF",co=BL_COMPANY,rows=(inv.lines||[]).map(l=>`<tr><td>${esc(l.desc)}</td><td class="num">${blQty(l.qty)}</td><td>${esc(l.unit||"")}</td><td class="num">${blMoney(l.price,c)}</td><td class="num">${blMoney(blRound(l.qty*l.price,c),c)}</td></tr>`).join("");
  const lines=[co.address,[co.phone,co.email].filter(Boolean).join(" · "),co.nif?"NIF : "+co.nif:"",co.rccm?"RCCM : "+co.rccm:""].filter(Boolean).map(x=>`<div>${esc(x)}</div>`).join("");
  return `<article class="bl-doc">${inv.status==="Annulée"?'<div class="bl-void">ANNULÉE</div>':""}
  <header class="bl-dh"><div><img src="logo-acti-forage.png" alt="" class="bl-logo"><b>${esc(co.name)}</b>${lines}</div><div class="bl-ref"><h2>FACTURE</h2><div><b>${esc(inv.number||"BROUILLON")}</b></div><div>Date : ${blFr(inv.date)}</div><div>Échéance : ${blFr(inv.dueDate)}</div></div></header>
  <section class="bl-cl"><small>Facturé à</small><b>${esc(inv.clientName)}</b>${inv.clientAddress?`<div>${esc(inv.clientAddress)}</div>`:""}${inv.clientTaxId?`<div>NIF : ${esc(inv.clientTaxId)}</div>`:""}</section>
  <table class="bl-t"><thead><tr><th>Désignation</th><th>Qté</th><th>Unité</th><th>Prix unitaire</th><th>Montant</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="bl-tot"><div>Sous-total HT <b>${blMoney(inv.subtotal,c)}</b></div>${inv.discount?`<div>Remise <b>− ${blMoney(inv.discount,c)}</b></div>`:""}<div>TVA ${blQty(inv.taxRate)} % <b>${blMoney(inv.taxAmount,c)}</b></div><div class="bl-grand">Total TTC <b>${blMoney(inv.total,c)}</b></div>${inv.paid?`<div>Déjà réglé <b>${blMoney(inv.paid,c)}</b></div><div>Reste à payer <b>${blMoney((inv.total||0)-(inv.paid||0),c)}</b></div>`:""}</div>
  ${inv.notes?`<p class="bl-notes-p">${esc(inv.notes)}</p>`:""}${co.bank?`<p class="bl-notes-p">Paiement : ${esc(co.bank)}</p>`:""}${co.mentions?`<p class="bl-notes-p">${esc(co.mentions)}</p>`:""}</article>`;
}
async function blLoadPay(id){
  try{const s=await blDb().collection("invoicePayments").where("invoiceId","==",id).get();blState.pay=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(b.date).localeCompare(String(a.date)));blState.payFor=id;}
  catch(e){console.warn("paiements",e.code||e.message);blState.pay=[];blState.payFor=id;}
}
function blDrawInvoice(inv){
  if(blState.payFor!==inv.id){blState.pay=[];blLoadPay(inv.id).then(()=>{if(blState.view===inv.id&&!blState.draft)blDrawInvoice(blState.invoices.find(i=>i.id===inv.id)||inv);});}
  const c=inv.currency||"GNF",can=["Émise","Payée partielle"].includes(inv.status);
  const pays=blState.pay.map(p=>`<tr><td>${blFr(p.date)}</td><td>${blMoney(p.amount,c)}</td><td>${esc(p.method)}</td><td>${esc(p.reference||"—")}</td><td>${esc(p.createdBy||"")}</td></tr>`).join("")||'<tr><td colspan="5" class="empty">Aucun paiement enregistré.</td></tr>';
  content.innerHTML=`<div class="panel-head"><div><h2>${esc(inv.number||"Brouillon")} <span class="tag ${BL_TAG[inv.status]||""}">${esc(inv.status)}</span></h2><small>${esc(inv.clientName)}${inv.status==="Annulée"&&inv.voidReason?" — annulée : "+esc(inv.voidReason):""}</small></div><button type="button" class="action ghost" data-bl-back>← Retour</button></div>
  <div class="toolbar">${inv.status==="Brouillon"?'<button type="button" class="action" data-bl-edit>Modifier le brouillon</button>':""}<button type="button" class="action ghost" data-bl-print>🖨 Imprimer / PDF</button><button type="button" class="action ghost" data-bl-csv>⇩ CSV</button>${can?'<button type="button" class="action" data-bl-pay>+ Enregistrer un paiement</button><button type="button" class="action ghost" data-bl-void>Annuler la facture</button>':""}</div>
  ${blInvoiceHtml(inv)}
  <section class="panel bl-pays"><h3>Encaissements</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Montant</th><th>Mode</th><th>Référence</th><th>Saisi par</th></tr></thead><tbody>${pays}</tbody></table></div></section>`;
}
function blPrint(inv){
  const old=document.getElementById("bl-print");if(old)old.remove();
  const d=document.createElement("div");d.id="bl-print";d.innerHTML=blInvoiceHtml(inv);document.body.appendChild(d);document.body.classList.add("bl-printing");
  const done=()=>{document.body.classList.remove("bl-printing");d.remove();};
  window.addEventListener("afterprint",done,{once:true});setTimeout(()=>{window.print();},50);
}
function blDownload(name,rows){
  const csv="\ufeff"+rows.map(r=>r.map(v=>csvQ(v)).join(";")).join("\r\n"),a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function blPayModal(inv){
  const rest=blRound((inv.total||0)-(inv.paid||0),inv.currency);
  blModal("Enregistrer un paiement",`<label>Date<input name="date" type="date" required value="${blToday()}"></label><label>Montant (${esc(inv.currency)}) *<input name="amount" type="number" min="0" step="any" required value="${rest}"></label><label>Mode<select name="method">${BL_METHODS.map(m=>`<option>${m}</option>`).join("")}</select></label><label>Référence<input name="reference" maxlength="60"></label>`,
  async d=>{
    const amount=blNum(d.amount);if(!(amount>0)||!d.date)throw Error("Vérifiez la date et le montant.");
    if(!navigator.onLine)throw Error("Connexion requise pour enregistrer un paiement.");
    const db=blDb(),iref=db.collection("invoices").doc(inv.id);
    await db.runTransaction(async tx=>{
      const s=await tx.get(iref),cur=s.data();if(!cur||!["Émise","Payée partielle"].includes(cur.status))throw Error("Cette facture n'est plus encaissable.");
      const paid=blRound((cur.paid||0)+amount,cur.currency);if(paid>cur.total+1e-6)throw Error("Montant supérieur au reste à payer.");
      tx.update(iref,{paid,status:paid>=cur.total?"Payée":"Payée partielle",updatedAt:blTs(),updatedBy:blEmail()});
      tx.set(db.collection("invoicePayments").doc(),{invoiceId:inv.id,invoiceNumber:inv.number||"",date:d.date,amount,method:BL_METHODS.includes(d.method)?d.method:"Autre",reference:(d.reference||"").trim(),createdAt:blTs(),createdBy:blEmail()});
    });
    blAudit("MODIFICATION",inv.number,{amount,method:d.method},"Paiement enregistré sur "+inv.number);notify("Paiement enregistré.");
    blState.payFor="";
  });
}
function blVoidModal(inv){
  blModal("Annuler la facture "+esc(inv.number),`<p class="wide">L'annulation est définitive : la facture reste archivée, ses relevés redeviennent facturables.${inv.paid?" <b>Attention : des paiements sont déjà enregistrés.</b>":""}</p><label class="wide">Motif *<input name="reason" maxlength="300" required></label>`,
  async d=>{
    const reason=(d.reason||"").trim();if(reason.length<3)throw Error("Indiquez un motif (3 caractères minimum).");
    await blDb().collection("invoices").doc(inv.id).update({status:"Annulée",voidReason:reason,voidedBy:blEmail(),voidedAt:blTs()});
    blAudit("MODIFICATION",inv.number,{reason},"Facture annulée : "+inv.number);notify("Facture annulée.");
  },"Annuler la facture");
}

// ---------- Événements ----------
function blOpen(id){
  const i=blState.invoices.find(x=>x.id===id);if(!i)return;
  if(i.status==="Brouillon"){blState.draft={...i,lines:(i.lines||[]).map(l=>({...l}))};}else{blState.view=id;blState.payFor="";}
  renderBilling();
}
document.addEventListener("click",e=>{
  const t=e.target;if(!t.closest)return;const g=a=>t.closest("["+a+"]");let el;
  if((el=g("data-bl-tab"))){blState.tab=el.dataset.blTab;renderBilling();return;}
  if(g("data-bl-new")){blNewModal();return;}
  if((el=g("data-bl-open"))){blOpen(el.dataset.blOpen);return;}
  if(g("data-bl-back")){blState.draft=null;blState.view=null;renderBilling();return;}
  if(g("data-bl-client-add")){blClientModal("");return;}
  if((el=g("data-bl-client-edit"))){blClientModal(el.dataset.blClientEdit);return;}
  if(g("data-bl-rate-add")){blRateModal("");return;}
  if((el=g("data-bl-rate-edit"))){blRateModal(el.dataset.blRateEdit);return;}
  if(g("data-bl-acct")){blAcctModal();return;}
  if(g("data-bl-recv-export")){blReceivablesCsv();return;}
  if(g("data-bl-export")){blDownload("factures-"+blToday()+".csv",[["Numéro","Date","Client","Devise","Sous-total HT","Remise","TVA","Total TTC","Encaissé","Reste","Statut"],...blState.invoices.map(i=>[i.number||"Brouillon",i.date,i.clientName,i.currency,i.subtotal,i.discount,i.taxAmount,i.total,i.paid,i.status==="Annulée"||i.status==="Brouillon"?0:(i.total||0)-(i.paid||0),i.status])]);return;}
  const d=blState.draft;
  if(d){
    if(g("data-bl-addline")){if(d.lines.length>=BL_MAX_LINES){notify("Maximum "+BL_MAX_LINES+" lignes.");return;}d.lines.push({desc:"",qty:1,unit:"",price:0,kind:"Autre"});blDrawLines();return;}
    if((el=g("data-bl-delline"))){d.lines.splice(Number(el.dataset.blDelline),1);blDrawLines();return;}
    if(g("data-bl-save")){blSaveDraft(false);return;}
    if(g("data-bl-issue")){blSaveDraft(true);return;}
    if(g("data-bl-deldraft")){blDeleteDraft();return;}
  }
  const inv=blState.view&&blState.invoices.find(i=>i.id===blState.view);
  if(inv){
    if(g("data-bl-edit")){blOpen(inv.id);return;}
    if(g("data-bl-print")){blPrint(inv);return;}
    if(g("data-bl-pay")){blPayModal(inv);return;}
    if(g("data-bl-void")){blVoidModal(inv);return;}
    if(g("data-bl-csv")){blDownload((inv.number||"brouillon")+".csv",[["Désignation","Quantité","Unité","Prix unitaire","Montant"],...(inv.lines||[]).map(l=>[l.desc,l.qty,l.unit,l.price,blRound(l.qty*l.price,inv.currency)]),[],["Sous-total HT","","","",inv.subtotal],["Remise","","","",inv.discount],["TVA","","","",inv.taxAmount],["Total TTC","","","",inv.total]]);return;}
  }
});
document.addEventListener("input",e=>{
  const t=e.target;if(!t||!t.dataset)return;
  if(t.id==="bl-q"){blState.q=t.value;blDrawRows();return;}
  const d=blState.draft;if(!d)return;
  if(t.dataset.blLine!==undefined){const i=Number(t.dataset.blLine),f=t.dataset.f;if(!d.lines[i])return;d.lines[i][f]=t.value;
    const a=document.getElementById("bl-amt-"+i);if(a)a.textContent=blMoney(blRound(blNum(d.lines[i].qty)*blNum(d.lines[i].price),d.currency),d.currency);blDrawTotals();return;}
  if(t.dataset.blH){d[t.dataset.blH]=t.value;blDrawTotals();}
});
document.addEventListener("change",e=>{if(e.target&&e.target.id==="bl-st"){blState.st=e.target.value;blDrawRows();}});
