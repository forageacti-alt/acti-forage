const CACHE="acti-forage-gmao-v2-6-8";
const ASSETS=["./","./index.html","./styles.css","./app.js","./parc.js","./crud.js","./settings.js","./audit.js","./maintenance.js","./maintenance-pro.js","./quickcreate.js","./photos.js","./shift-reports.js","./operations.js","./haulage.js","./inspections.js","./tickets.js","./billing.js","./pilotage.js","./manifest.webmanifest","./pwa-install.js","./firebase-config.js","./firebase-init.js","./firebase-app-compat.js","./firebase-auth-compat.js","./firebase-firestore-compat.js","./icon-maskable-512.png","./logo-acti-forage.png","./icon-192.png","./icon-512.png","./hero-mine.jpg","./machine-dozer.jpg","./machine-compressor.jpg","./machine-drill.jpg","./machine-excavator.jpg"];
// Installation tolérante : un fichier manquant ne bloque plus l'installation du service worker.
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>Promise.all(ASSETS.map(url=>cache.add(url).catch(()=>{})))).then(()=>self.skipWaiting()));});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
// Réseau d'abord (les mises à jour de l'application sont donc toujours reçues), cache en secours hors connexion.
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return; // SDK Cloud et API Google : jamais interceptés
  event.respondWith(fetch(req).then(response=>{
    if(response&&response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));}
    return response;
  }).catch(()=>caches.match(req).then(cached=>cached||(req.mode==="navigate"?caches.match("./index.html"):Response.error()))));
});
