(function () {
  const status = (state, message) => {
    window.ACTI_FIREBASE_STATUS = { state, message };
    document.dispatchEvent(new CustomEvent("acti-firebase-status", { detail: window.ACTI_FIREBASE_STATUS }));
  };

  if (!window.firebase || !window.ACTI_FIREBASE_CONFIG) {
    status("error", "SDK Firebase indisponible");
    return;
  }

  try {
    const app = firebase.apps.length
      ? firebase.app()
      : firebase.initializeApp(window.ACTI_FIREBASE_CONFIG);

    // Analytics n'est activé que sur un domaine web compatible (pas en ouverture file://).
    let analytics = null;
    if (location.protocol === "https:" || location.hostname === "localhost") {
      try {
        if (firebase.analytics && firebase.analytics.isSupported) {
          firebase.analytics.isSupported().then(ok => {
            if (ok) analytics = firebase.analytics(app);
          }).catch(() => {});
        }
      } catch (_) {}
    }

    const auth = firebase.auth();
    const db = firebase.firestore();
    const storage = firebase.storage();

    // Persistance locale de la session d'authentification.
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});

    window.ACTI_FIREBASE = { app, auth, db, storage, get analytics() { return analytics; } };
    status("ready", "SDK Firebase initialisé – en attente d'authentification");
    auth.onAuthStateChanged(user => {
      window.ACTI_FIREBASE_USER = user || null;
      status(user ? "authenticated" : "unauthenticated",
        user ? "Connecté à Firebase" : "Firebase initialisé – utilisateur non connecté");
    });
  } catch (error) {
    console.error("Erreur d'initialisation Firebase :", error);
    status("error", "Initialisation Firebase impossible : " + (error.message || "erreur inconnue"));
  }
})();