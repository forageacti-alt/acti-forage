# ACTI-FORAGE GMAO PRO — v2.6.4

- Plusieurs magasins : nouvelle collection `warehouses` (nom, emplacement, actif/inactif). Le « Magasin principal » existe d'office et reçoit le stock existant (aucune migration).
- Stock par magasin : champ `stocks` sur chaque pièce ; `stock` reste le total (seuils et alertes inchangés).
- Mouvements : entrée / sortie dans un magasin choisi, et nouveau **transfert entre magasins** (source → destination, total inchangé). Contrôle du stock disponible dans le magasin source.
- Une sortie reste obligatoirement reliée à un véhicule.
- Panneau « Magasins » (valeur et nombre de références par magasin) ; désactivation refusée tant qu'un magasin contient du stock.
- Historique et export CSV : magasin (et destination pour un transfert) / répartition par magasin.
- À déployer : `firebase deploy --only firestore:rules`, puis publier les fichiers statiques et actualiser la PWA.
