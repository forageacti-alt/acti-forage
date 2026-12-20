(function () {
  const status = (state, message) => {
    window.ACTI_FIREBASE_STATUS = { state, message };
    document.dispatchEvent(new CustomEvent("acti-firebase-status", { detail: window.ACTI_FIREBASE_STATUS }));
  };

  if (!window.firebase || !window.ACTI_FIREBASE_CONFIG) {
    status("error", "SDK Cloud indisponible");
    return;
  }

  try {
    const app = firebase.apps.length
      ? firebase.app()
      : firebase.initializeApp(window.ACTI_FIREBASE_CONFIG);

    // V2.3.1 : le SDK est hébergé localement (vendor/). Analytics et Storage ne sont pas utilisés par l'application.
    const auth = firebase.auth();
    const db = firebase.firestore();

    // V2.3.1 : persistance hors-ligne (IndexedDB). Les saisies faites sans réseau sont mises en file d'attente
    // et envoyées à la reconnexion. Échoue sans conséquence si le navigateur ne la supporte pas.
    db.enablePersistence({ synchronizeTabs: true }).then(() => {
      window.ACTI_OFFLINE_PERSISTENCE = true;
    }).catch(err => {
      window.ACTI_OFFLINE_PERSISTENCE = false;
      console.warn("Persistance hors-ligne indisponible :", err && err.code);
    });

    // Persistance locale de la session d'authentification.
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});

    window.ACTI_FIREBASE = { app, auth, db };
    status("ready", "SDK Cloud initialisé – en attente d'authentification");
    auth.onAuthStateChanged(user => {
      window.ACTI_FIREBASE_USER = user || null;
      status(user ? "authenticated" : "unauthenticated",
        user ? "Connecté au Cloud" : "Cloud initialisé – utilisateur non connecté");
    });
  } catch (error) {
    console.error("Erreur d'initialisation Cloud :", error);
    status("error", "Initialisation Cloud impossible : " + (error.message || "erreur inconnue"));
  }
})();