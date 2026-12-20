# ACTI-FORAGE GMAO PRO — v2.6.2

- Export comptable : troisième fichier « écritures comptables » en partie double (Date, Journal, N° pièce, Compte, Libellé, Débit, Crédit, Devise).
  - Vente (journal VT) : débit 411 pour le TTC ; crédit 706 pour le HT net de remise et crédit 4431 pour la TVA.
  - Annulation : écriture inverse à la date d'annulation (une facture annulée dans la période apparaît même si elle date d'une période précédente).
  - Encaissement : débit 571 (espèces, journal CA) ou 521 (banque, chèque, Mobile Money, journal BQ) ; crédit 411.
- Les numéros de comptes sont dans `BL_ACCOUNTS` (haut de `billing.js`) : valeurs SYSCOHADA usuelles, à faire valider/adapter par votre comptable (Mobile Money pointé sur 521 par défaut).
- Pas de conversion de devise : chaque écriture porte sa devise.
- Aucune nouvelle règle Firestore. Les requêtes par date d'annulation (`voidedAt`) et de facture n'ont besoin d'aucun index composite.
