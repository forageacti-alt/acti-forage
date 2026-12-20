# ACTI-FORAGE GMAO PRO — v2.4.0

- Nouveau module « Inspections avant poste » : checklist par type d'engin (niveaux, freins, fuites, sécurité, équipement), remplie sur téléphone (OK / Anomalie / N/A, « Tout conforme »).
- Toute anomalie crée automatiquement une panne (priorité Critique si un point de sécurité est défaillant, Haute à partir de 3 anomalies, sinon Moyenne), liée à l'inspection.
- Hors-ligne : l'inspection et la panne partent dans le même lot, avec une référence de secours PAN-AAAA-Ixxxxxxxx.
- Tableau de bord du module : engins inspectés / non inspectés aujourd'hui, anomalies, historique, export CSV, annulation motivée (responsable).
- Règles Firestore : nouvelle collection `inspections` (append-only, annulation seule) — à déployer : `firebase deploy --only firestore:rules`.
