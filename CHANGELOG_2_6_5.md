# ACTI-FORAGE GMAO PRO — v2.6.5

- Listes de choix des formulaires : option « ＋ Créer nouveau… » en fin de liste (responsable / admin).
  - Fiches liées : machine / camion / pelle (formulaire machine, type pré-rempli pour camion et pelle), client de facturation, magasin. La fiche créée est automatiquement sélectionnée.
  - Listes de valeurs libres : type d'engin, spécialité, équipe / poste (techniciens, opérateurs), catégorie de coût, unité de production. Valeurs partagées entre utilisateurs (collection `listOptions`).
- Listes à valeurs fixes non étendues (priorité, statut, poste Jour/Nuit, devise, mode de paiement, rôle, produit carburant, nature de tarif) : elles pilotent des calculs ou des règles.
- « Assigné à » : non étendu (les comptes utilisateurs se créent par inscription / Cloud Auth).
- À déployer : `firebase deploy --only firestore:rules`, publier les fichiers statiques et actualiser la PWA.
