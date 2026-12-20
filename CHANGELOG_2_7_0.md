# ACTI-FORAGE GMAO PRO — v2.7.0

- Nouveau : gestion des tanks de carburant (menu « Tanks carburant ») — nom, site, produit, capacité, stock initial, seuil d'alerte, statut actif/inactif.
- Nouveau : « Réceptions carburant » — livraisons dans un tank (fournisseur, n° de bon de livraison, prix) et ajustements de jauge (+/−, réservés aux responsables et administrateurs).
- Ravitaillements : nouveau champ « Tank source ». Les litres sont déduits automatiquement du stock du tank choisi.
- Stock actuel = stock initial + réceptions et ajustements (+) − ajustements (−) − ravitaillements liés au tank. Il s'affiche en cartes avec jauge de remplissage sur la page Carburant, avec les alertes « Niveau bas » et « Stock négatif ».
- Les anciens ravitaillements (sans tank) ne sont pas déduits : indiquer le stock initial à la date de mise en service.
- À déployer : publier les fichiers statiques, **republier les règles Firestore** (nouvelles collections fuelTanks et fuelReceipts), puis actualiser la PWA.
