# ACTI-FORAGE GMAO PRO — v2.6.6

- Pneumatiques : le champ « Dimension » devient une liste de choix (dimensions courantes engins miniers / poids lourds : 27.00R49, 24.00R35, 18.00R25, 29.5R25, 315/80R22.5, etc.) avec « ＋ Ajouter une valeur… » pour en créer d'autres, partagées entre utilisateurs (`listOptions/tireDims`).
- Champ facultatif : « — non renseignée — » possible. Les dimensions déjà saisies en texte libre restent affichées et modifiables.
- À déployer : `firebase deploy --only firestore:rules`, publier les fichiers statiques et actualiser la PWA.
