ACTI-FORAGE GMAO PRO V1.8.0 — OPÉRATIONS MINIÈRES
================================================

NOUVEAUTÉS
- Module Opérations minières.
- Relevés de production par équipement et par poste (Jour/Nuit).
- Saisie des heures de marche et des heures planifiées.
- Journal des arrêts planifiés et non planifiés.
- Calculs indicatifs de disponibilité et d'utilisation à partir des relevés réels.
- Historique append-only côté application et export CSV / impression PDF.
- Accès au module pour administrateur, responsable maintenance et technicien.

INSTALLATION
1. Sauvegarder intégralement la version précédente et Firestore.
2. Décompresser l'archive à plat dans le dossier de publication.
3. Conserver votre firebase-config.js existant (ne pas remplacer vos clés/projet par un exemple).
4. Déployer les règles : firebase deploy --only firestore:rules
5. Publier les fichiers statiques puis forcer l'actualisation du navigateur/PWA.

COLLECTIONS FIRESTORE AJOUTÉES
- productionLogs : relevés de production / activité par machine et poste.
- equipmentEvents : arrêts planifiés, arrêts non planifiés et remises en service.

SÉCURITÉ ET LIMITES
- Les nouveaux journaux sont lisibles par le personnel autorisé et créables par les rôles de l'application.
- Les règles interdisent update/delete depuis le client pour ces deux collections.
- Les événements append-only côté client ne sont pas inviolables face à un administrateur Firebase ou à un accès privilégié. Une garantie renforcée exige un backend de confiance et des droits IAM adaptés.
- Les formulaires nécessitent des équipements déjà enregistrés dans equipment.
- Les indicateurs ne sont pas préremplis avec des chiffres fictifs.

DÉFINITIONS DES INDICATEURS
- Disponibilité indicative = (heures planifiées - arrêts non planifiés saisis) / heures planifiées.
- Utilisation indicative = heures de marche saisies / heures planifiées.
- Production = somme des quantités saisies ; les unités restent affichées par relevé, ne pas additionner des unités différentes pour un KPI officiel.
- Les arrêts planifiés et non planifiés sont des événements déclaratifs. Éviter les doubles comptes entre relevés de poste et événements.
- Les formules doivent être validées par la direction du site avant usage contractuel ou HSE.

IMPORTANT
La version est préparée pour la structure Firebase existante, mais doit être testée sur le projet réel (règles, rôles, indexes éventuels, authentification et écritures). Ne pas publier avant sauvegarde et recette fonctionnelle.


V1.9.0 — CYCLES DE TRANSPORT / TONNAGE
======================================
NOUVEAUTÉS
- Saisie des voyages par camion et par poste Jour/Nuit.
- Association facultative d'une pelle de chargement.
- Conducteur, destination et charge utile (tonnes).
- Détail du cycle : attente chargement, chargement, trajet chargé, déchargement, retour à vide.
- Calcul du cycle total et du rendement indicatif en tonnes/heure.
- Synthèse par camion, tonnage par poste, historique et export CSV / impression PDF.
- Collection Firestore haulCycles, lecture personnel, création personnel autorisé, update/delete interdits depuis le client.

INSTALLATION
1. Sauvegarder V1.8.0 et Firestore.
2. Extraire les fichiers à plat et conserver firebase-config.js du projet.
3. Déployer les règles : firebase deploy --only firestore:rules
4. Publier les fichiers statiques.
5. Actualiser le navigateur/PWA et vérifier le menu « Cycles camions & tonnage ».

PARAMÉTRAGE ET VALIDATION
- Le formulaire présente les camions et pelles déjà inscrits dans la collection equipment. Vérifier que leur désignation contient CAMION et PELLE.
- Le plafond de saisie de charge utile est un garde-fou technique large (300 t), pas une capacité nominale approuvée. Paramétrer les limites par modèle selon la plaque constructeur et les consignes du site.
- Les cycles sont saisis individuellement. Ne pas interpréter les chiffres comme une production officielle avant rapprochement avec les tickets de pesée, dispatch/FMS et règles de comptage du site.
- Le rendement t/h est charge utile / durée complète du cycle en heures. Il s'agit d'un indicateur calculé sur les cycles enregistrés, pas d'un KPI contractuel.
- Les corrections sont à enregistrer comme un nouveau cycle correctif, pas par modification de l'historique.

SÉCURITÉ
- Les règles empêchent update/delete client pour haulCycles ; ceci n'empêche pas un administrateur Firebase / compte privilégié d'intervenir. Pour un journal inviolable, prévoir backend de confiance et IAM.
- Tester les rôles, les règles, les écritures et la lecture sur le projet Firebase réel avant publication.


V2.0.0 — PILOTAGE DE LA PRODUCTION MINIÈRE
==========================================
NOUVEAUTÉS
- Tableau de pilotage consolidé sur 7, 30 ou 90 jours.
- Tonnage réel consolidé à partir des cycles enregistrés dans haulCycles.
- Objectifs de tonnage par date et par poste Jour/Nuit dans productionTargets.
- Comparaison réalisé / objectif, écart en tonnes et alerte indicative sous 90 %.
- Analyse des performances par camion : voyages, tonnage, cycle moyen et charge moyenne.
- Analyse des pelles associées aux cycles : voyages et tonnage attribués.
- Indicateurs des postes Jour/Nuit, heures de marche et rendement indicatif.
- Export CSV et impression / PDF.
- Gestion des objectifs réservée aux rôles administrateur et responsable maintenance.

INSTALLATION V2.0.0
1. Sauvegarder l'archive actuelle et effectuer une sauvegarde Firestore.
2. Décompresser tous les fichiers à plat, sans sous-dossiers.
3. Conserver votre firebase-config.js et votre configuration de projet existants.
4. Déployer les règles mises à jour : firebase deploy --only firestore:rules
5. Publier les fichiers statiques et actualiser le cache PWA.
6. Vérifier le menu « Pilotage production », les autorisations et les écritures d'objectifs.

COLLECTION AJOUTÉE
- productionTargets : un objectif par date et poste. L'identifiant du document est YYYY-MM-DD_jour ou YYYY-MM-DD_nuit. Un nouvel enregistrement sur la même date/poste remplace l'objectif existant.

MÉTHODE ET LIMITES
- Le tonnage réel du tableau de bord provient uniquement des cycles haulCycles ; ne pas additionner la productionQuantity de productionLogs aux tonnes des cycles, car les unités et périmètres peuvent se chevaucher.
- Les performances des pelles sont attribuées uniquement lorsque shovelCode est renseigné dans un cycle.
- Le rendement global affiché = tonnage des cycles / heures de marche saisies sur la période. Il est indicatif et ne doit pas être assimilé à un KPI contractuel.
- L'alerte sous 90 % est un seuil applicatif indicatif ; valider le seuil officiel avec la direction du site.
- Les objectifs ne sont pas préremplis. Les saisir selon les objectifs approuvés par le site.
- Les résultats ne sont pas des KPI officiels avant rapprochement avec tickets de pesée, dispatch/FMS, consignes de comptage et relevés des équipes.

SÉCURITÉ
- Les objectifs sont lisibles par le personnel autorisé ; leur création/modification est réservée aux administrateurs et responsables. La suppression est réservée aux administrateurs.
- Déployer et tester les règles sur le projet Firebase réel avant mise en production. Aucune connexion au projet réel, compilation des règles ou recette Firebase n'a été exécutée lors de la préparation de cette archive.


V2.1.0 — REFONTE VISUELLE DES FORMULAIRES
=========================================
- Habillage premium bleu marine / blanc des formulaires.
- Champs plus grands, libellés renforcés, espacements réguliers et états de focus visibles.
- Boutons de validation plus lisibles et cohérents.
- Tableaux et panneaux harmonisés avec les formulaires.
- Adaptation mobile : formulaires en une colonne, champs tactiles et tableaux défilants.
- Les traitements JavaScript, collections Firestore et règles métier de V2.0.0 sont conservés.
- Le cache du service worker est renouvelé pour forcer la récupération des nouveaux styles.

Cette mise à jour est principalement visuelle. Elle n'a pas été connectée ni testée sur le projet Firebase réel.


V2.2.0 — IDENTITÉ GRAPHIQUE MAQUETTE 1
======================================
- Harmonisation visuelle des panneaux de saisie avec les fiches terrain A4.
- Palette bleu marine / blanc / orange, bandeaux et accents de formulaire.
- Hiérarchie des titres et libellés renforcée.
- États de focus et boutons de validation harmonisés.
- Adaptation responsive conservée pour ordinateur, tablette et mobile.
- Les scripts métier, collections Firestore, règles et mécanismes Firebase ne sont pas modifiés.
- Cache du service worker renouvelé pour distribuer la nouvelle identité visuelle.

DÉPLOIEMENT
1. Sauvegarder la version actuellement publiée.
2. Extraire les fichiers à plat.
3. Conserver le firebase-config.js propre au projet.
4. Publier les fichiers statiques puis actualiser la PWA / vider l'ancien cache si nécessaire.
5. Vérifier l'affichage sur ordinateur et mobile, puis tester les formulaires avec les rôles du site.

Cette version est une mise à jour graphique. Aucune connexion ou recette sur le projet Firebase réel n'a été exécutée.


VERSION 2.3.0 — FILTRES AVANCÉS
- Filtres multi-critères sur les listes de maintenance : recherche, statut, priorité, machine et intervalle de dates.
- Filtres du parc : recherche, type d'engin, état et site/affectation.
- Filtres des cycles camions : recherche, période, poste, camion et pelle.
- Boutons de réinitialisation et interface responsive.
- Aucun changement du schéma Firestore ni des règles de sécurité.


VERSION 2.3.1 — CORRECTIFS D'AUDIT
==================================
Voir CHANGELOG_2_3_1.md pour le détail. ORDRE DE DÉPLOIEMENT OBLIGATOIRE :
1. Déployer d'abord firestore.rules (firebase deploy --only firestore:rules).
2. Puis publier l'application (hébergement) : les fichiers firebase-*-compat.js doivent être publiés avec le reste.
3. Ouvrir l'application deux fois (le service worker se renouvelle), puis tester avec un compte de chaque rôle.
4. Dans la console Firebase : désactiver aussi le compte Authentication d'un utilisateur désactivé dans l'application
   (les règles lui retirent déjà tout accès aux données, mais son compte de connexion reste actif).
5. Les en-têtes de sécurité sont actifs ; la Content-Security-Policy est en mode « Report-Only » : la surveiller
   (console du navigateur) pendant quelques jours avant de la passer en mode bloquant.

Cette version n'a PAS été testée sur le projet Firebase réel ni avec l'émulateur de règles (non disponible dans l'environnement de revue).
Un test de fumée automatisé (chargement de tous les modules, 17 pages, rôles admin/technicien, données simulées) a été exécuté avec succès.
