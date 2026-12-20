// Capture précoce de l'invite d'installation (avant le chargement de app.js) pour ne jamais la rater.
window.__installEvt=null;
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installEvt=e;});
