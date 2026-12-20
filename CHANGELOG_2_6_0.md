# ACTI-FORAGE GMAO PRO — v2.6.0

- Nouveau module « Facturation » (menu, réservé aux responsables et administrateurs) : clients, grille tarifaire, factures, encaissements, impression/PDF, export CSV.
- Clients : coordonnées, devise, délai de paiement et machines affectées (seules les machines affectées sont facturées).
- Tarifs : par machine, par type d'engin ou général ; natures Heures machine, Tonnage, Main-d'œuvre, Location, Autre ; devises GNF, USD, XOF, EUR (aucune conversion automatique).
- Nouvelle facture : lignes générées depuis les relevés de la période (heures de marche `productionLogs`, tonnage `haulCycles`, coûts `maintenanceCosts` avec majoration optionnelle) ou facture libre. Aucun prix n'est inventé : sans tarif la ligne est à 0 et signalée.
- Anti-doublon : une même période ne peut pas être facturée deux fois pour le même client et la même nature (contrôle côté application, annulez la facture pour libérer la période).
- Cycle de vie : Brouillon (modifiable) -> Émise (numéro FAC-AAAA-0001, montants figés par les règles Firestore) -> Payée partielle / Payée ; Annulée avec motif (jamais supprimée). Paiements append-only (`invoicePayments`).
- TVA par facture (18 % par défaut, modifiable), remise en montant. À valider avec votre comptable.
- Journal d'audit : création, émission, paiement, annulation.
- Règles Firestore : `billingClients`, `billingRates`, `invoices`, `invoicePayments`, compteur `invoices`. À déployer AVANT de publier les fichiers : `firebase deploy --only firestore:rules`.
- À renseigner : `BL_COMPANY` en haut de `billing.js` (adresse, NIF, RCCM, banque, mentions légales) pour qu'elles apparaissent sur la facture.
- Limites connues : la numérotation est continue (pas de remise à zéro annuelle) ; l'émission et les paiements exigent une connexion ; un paiement ne peut pas être corrigé après coup (passer par l'annulation de la facture).
