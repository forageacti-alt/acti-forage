# ACTI-FORAGE GMAO PRO — v2.3.1 (correctifs de l'audit de la v2.3.0)

## Corrigé
**Sécurité / règles Firestore**
- Un compte désactivé (`active:false`) perd immédiatement tout accès aux données (règle `role()`), et l'application le déconnecte en direct (surveillance du profil). Un changement de rôle recharge l'application.
- Journal d'audit : lecture réservée aux responsables/admin (page retirée aux techniciens) ; liste « charger plus ».
- Technicien : ne peut plus réécrire n'importe quel champ d'une panne (statut, priorité, diagnostic, compteur/durée, notes seulement).
- `fuelLogs` et `maintenanceCosts` : mises à jour validées, auteur/date d'origine immuables.
- Compteur d'un engin : ne peut plus diminuer (sauf administrateur).
- Cycles camions : temps de cycle recontrôlé côté serveur (somme des étapes).
- En-têtes HTTP (nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy) + CSP en Report-Only.
- Injection de formules CSV neutralisée (tous les exports).

**Exactitude des chiffres**
- Fin des `limit()` silencieux : les cycles, relevés, arrêts et objectifs sont lus par période (95 jours) avec avertissement si la limite de 5000 est atteinte. Les listeners dupliqués du pilotage sont supprimés (partage avec Cycles camions / Opérations).
- **Annulation** des enregistrements append-only (cycles, relevés, arrêts) par un responsable, avec motif obligatoire ; ils sont barrés et exclus de tous les totaux. Les valeurs d'origine sont conservées.
- « Rendement camions » = tonnes / heures de marche des camions uniquement (avant : toutes machines confondues).
- « Production enregistrée » n'additionne plus des unités différentes.
- Disponibilité calculée : seuls les arrêts des engins relevés sur la période sont retenus.
- Dates locales (plus d'UTC) ; catégorie « Camions » dans le tableau de bord ; rapports : lecture des 1000 plus récents (et non 600 au hasard) avec avertissement.

**Fiabilité terrain**
- SDK Firebase hébergé localement (`firebase-*-compat.js`) + persistance Firestore hors-ligne : l'application démarre sans réseau et les saisies sont envoyées au retour de la connexion (plus de blocage ni de doublons).
- Les formulaires et filtres ne sont plus effacés par les mises à jour temps réel.
- Numéro OT/PAN et document créés dans une seule transaction (plus de trous de numérotation) ; garde-fou contre les OT en double pour un même plan.
- Clôture d'entretien atomique (historique + plan + compteur) avec formulaire (fini `prompt()`).
- Création d'une pièce : refuse d'écraser une référence existante.

**Données fictives et interface**
- Suppression des données de démonstration (page Pièces de rechange, activités récentes, graphique, badge « 3 »). Graphique, activités et alertes (cloche) calculés sur les données réelles ; la page Pièces de rechange affiche le vrai magasin.
- Filtres v2.3.0 : priorité/machine affichés seulement où ils ont un sens, dates sans fuite des enregistrements non datés, export CSV = lignes filtrées, filtres cycles sur tout l'historique chargé (500 lignes).
- Plans préventifs : désactivation / réactivation possibles. Mot de passe initial : bouton de génération.
- Version affichée unique (`APP_VERSION`), compatibilité navigateurs plus anciens (`??=` supprimé).

## Non traité (recommandations)
- Authentification multi-facteurs, App Check, restriction de la clé API par domaine ; désactivation du compte Auth (Admin SDK / Cloud Function).
- Journal d'audit infalsifiable (écriture côté serveur) ; contrôle serveur du stock (aujourd'hui un responsable peut modifier un stock sans mouvement).
- Liaison automatique panne → état de l'engin ; alimentation du compteur par les heures de marche.
- Validation stricte des schémas dans les règles (`keys().hasOnly`), passage de la CSP en mode bloquant après observation.
- Tests automatisés, modules ES, accessibilité des modales (rôle ARIA, piège de focus), pièces jointes (Storage verrouillé).
