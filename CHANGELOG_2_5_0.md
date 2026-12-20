# ACTI-FORAGE GMAO PRO — v2.5.0

- Nouveau module « Tickets & messagerie » : ticket pour un incident, une panne, une demande (priorité, machine concernée, description, jusqu'à 3 photos).
- Fil de discussion en temps réel par ticket (Firestore `onSnapshot`), photos dans les messages (miniature immédiate, image complète au toucher), envoi hors-ligne avec reprise automatique.
- Assignation à un membre du personnel (annuaire `staffDirectory`), bouton « Prendre en charge », statuts Ouvert → En cours → En attente → Résolu → Clos (clôture et réouverture : responsable). Chaque changement est tracé dans le fil et dans le journal d'audit.
- Pastille rouge de messages non lus dans le menu et filtre « Non lus » (marqueur de lecture par personne : `ticketReads`).
- Bouton « Déclarer comme panne » : crée la panne PAN- correspondante et la lie au ticket.
- Numérotation TKT-AAAA-0001 (compteur `counters/tickets`) ; hors-ligne : référence de secours TKT-AAAA-Lxxxxxxxx.
- Règles Firestore : `tickets`, `tickets/{id}/messages` (append-only), `ticketPhotos`, `ticketReads`, `staffDirectory`, compteur `tickets`. À déployer AVANT de publier les fichiers : `firebase deploy --only firestore:rules`.
- Annuaire : chaque utilisateur s'y inscrit à sa connexion ; l'administrateur complète les comptes manquants à sa première connexion en V2.5.0, puis création/modification de compte (Paramètres) le mettent à jour.
