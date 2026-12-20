# ACTI-FORAGE GMAO PRO — v2.7.2

- Nouveau menu « Documents véhicules » : assurance, carte grise, visite technique, vignette/taxe, permis/autorisation d'exploiter, contrôle réglementaire, contrat de location, autre — par machine, avec n° du document, organisme, dates d'émission et d'expiration, coût et photos/scans (4 max).
- Validité calculée automatiquement : Valide, Expire bientôt (30 jours ou moins), Expiré, Sans échéance. Liste triée par date d'expiration, panneau de suivi en tête de page et machines sans aucun document signalées.
- La cloche d'alertes compte désormais les documents expirés ou à renouveler.
- Droits : création/modification par administrateur et responsable, consultation par les techniciens, suppression par l'administrateur.
- À déployer : publier les fichiers statiques, **republier les règles Firestore** (nouvelle collection vehicleDocs et autorisation des photos), puis actualiser la PWA.
