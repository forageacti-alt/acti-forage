# ACTI-FORAGE GMAO PRO — v2.4.1

- Photos sur les anomalies d'inspection : bouton « Ajouter une photo » (appareil photo ou galerie) sur chaque point en anomalie, 2 photos par point, 6 par inspection.
- Compression automatique dans le téléphone (≈100-200 Ko par photo) puis enregistrement dans Firestore (collection `inspectionPhotos`) : aucun service à activer, fonctionne hors-ligne.
- Galerie dans le détail de l'inspection, avec agrandissement plein écran ; nombre de photos visible dans l'historique.
- Règles Firestore : `inspectionPhotos` (création seule, lecture du personnel). À déployer : `firebase deploy --only firestore:rules`.
