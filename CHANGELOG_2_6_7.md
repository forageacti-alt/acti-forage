# ACTI-FORAGE GMAO PRO — v2.6.7

- Upload de photos : machines du parc (3 max), pannes, ordres de travail et pneus (4 max). Prise de vue directe (mobile) ou choix dans la galerie ; recompression automatique dans le navigateur (aucun Cloud Storage requis, même principe que les inspections et tickets).
- Stockage : miniature dans la fiche, image complète dans la collection `recordPhotos` (suppression de la fiche = suppression de ses images).
- Visionneuse zoomable : pincer pour zoomer, double-tap / double-clic, molette, boutons − / 1:1 / +, glisser pour déplacer, balayage ou flèches entre photos, Échap pour fermer. Elle sert aussi aux photos des inspections et des tickets.
- Parc machines : nouvelle colonne « Photo » (photo réelle, sinon image du type d'engin) ; tableau de bord : photo réelle sur les cartes.
- Pannes / OT / pneus : bouton « 📷 n » dans la liste pour voir les photos.
- Règles Firestore : collection `recordPhotos` ; les techniciens peuvent joindre des photos aux pannes et OT.
- À déployer : `firebase deploy --only firestore:rules`, publier les fichiers statiques et actualiser la PWA.
