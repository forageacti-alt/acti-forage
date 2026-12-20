# ACTI-FORAGE GMAO PRO — v2.3.2

## Modifié
- **CSP bloquante** (`Content-Security-Policy`, vercel.json et firebase.json) : la politique de la v2.3.1 n'était qu'en mode rapport. Aucun gestionnaire d'événement en ligne ni eval dans le code ; si un écran se comporte mal après déploiement, ouvrir la console du navigateur (messages « Refused to … ») et repasser temporairement la clé en `Content-Security-Policy-Report-Only`.
- **Règles Firestore, schémas stricts** (`keys().hasOnly`) sur `audit_logs` (et son champ `actor`), `partMovements` et `maintenanceCosts` (création) : tout champ inattendu est refusé.
- Version 2.3.2 ; cache du service worker incrémenté.

## Toujours non traité
- Journal d'audit infalsifiable (écriture côté serveur / Cloud Function), MFA, App Check, restriction de la clé API.
- Schémas stricts des autres collections (relèves, cycles, arrêts, etc.) : à faire après test avec des données réelles.

## Déploiement
1. `firebase deploy --only firestore:rules` puis redéployer l'application.
2. Tester : connexion, saisie d'un coût, mouvement de stock, création d'un OT (génère une écriture d'audit).
