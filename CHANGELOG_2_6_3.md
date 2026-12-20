# ACTI-FORAGE GMAO PRO — v2.6.3

- Pièces de rechange : toute **sortie** de pièce (remplacement/consommation) doit désormais être reliée à un véhicule / équipement du parc (champ obligatoire, vérifié dans l'application et dans `firestore.rules`).
- Le coût « Pièces » généré indique le véhicule dans sa description ; l'historique des mouvements affiche code + désignation du véhicule.
- Les entrées en stock restent possibles sans véhicule.
- À déployer : `firebase deploy --only firestore:rules`, puis publier les fichiers statiques.
