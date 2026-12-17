ACTI-FORAGE SARL – GMAO PRO – CONFIGURATION FIREBASE

Cette version ajoute la configuration Firebase transmise par le propriétaire du projet :
- Firebase App initialisé
- Firebase Authentication prêt (persistance locale de session)
- Cloud Firestore initialisé
- Firebase Storage initialisé
- Firebase Analytics chargé et activé uniquement lorsque le contexte le permet
- Indicateur d'état Firebase dans l'en-tête

IMPORTANT : cette étape initialise les SDK. Elle ne prouve pas encore que le projet est joignable,
que les services sont activés dans la console Firebase, ni que l'authentification ou les données
fonctionnent de bout en bout. Les formulaires métier ne sont pas encore reliés à Firestore.

MISE EN ROUTE
1. Décompresser le ZIP.
2. Ouvrir le dossier avec VS Code.
3. Démarrer avec Live Server (ou héberger sur Firebase Hosting).
4. Dans Firebase Console, vérifier que Authentication, Firestore et Storage sont activés.
5. Déployer firestore.rules et storage.rules après validation de la politique de rôles.

SÉCURITÉ
- La configuration Web et son apiKey sont présentes côté navigateur par conception ; elles ne sont
  pas des mots de passe. Restreindre néanmoins la clé API aux API/domaines nécessaires dans Google Cloud.
- Ne jamais mettre de clé privée de compte de service dans le navigateur.
- Les règles Firestore et Storage fournies ici refusent temporairement tout accès. C'est volontaire :
  il faut définir les rôles et les autorisations avant d'ouvrir les données.
- Ne pas utiliser en production avant authentification, règles par rôle, tests et sauvegardes.

DONNÉES DU TABLEAU DE BORD
Les chiffres et activités du tableau de bord sont encore des données de démonstration.


MISE À JOUR V1.0.4 – ÉCRAN DE CONNEXION
- Écran de connexion conçu selon la maquette ACTI-FORAGE fournie.
- Authentification e-mail/mot de passe via Firebase Authentication.
- Option « Se souvenir de moi » (persistance locale ou session).
- Afficher/masquer le mot de passe.
- Réinitialisation du mot de passe par e-mail Firebase.
- L'application et le tableau de bord sont masqués avant authentification.
- Mise en page responsive téléphone, tablette et ordinateur.

PRÉREQUIS : activer le fournisseur E-mail/Mot de passe dans Firebase Authentication et créer les comptes des utilisateurs depuis la console Firebase. Aucun compte administrateur par défaut n'est créé par cette archive.


INSTALLATION SUR PC ET TELEPHONE (PWA)
- Déployer l'application sur un hébergement HTTPS (Firebase Hosting recommandé).
- Sur Android/Chrome : appuyer sur « Installer l’application » dans l'écran de connexion, ou utiliser le menu Chrome > Installer l'application.
- Sur iPhone/iPad : Safari > Partager > Sur l'écran d'accueil.
- Sur ordinateur : Chrome/Edge > bouton Installer ou menu du navigateur > Installer cette application.
- Le bouton déclenche la fenêtre native lorsque le navigateur autorise l'installation ; sinon il affiche les instructions adaptées.
- Le service worker met en cache l'interface et les images pour permettre l'ouverture du shell hors connexion. Les fonctions Firebase nécessitent une connexion réseau pour se synchroniser.
- L'installation PWA exige HTTPS (sauf localhost).


V1.0.6 – AJUSTEMENT AFFICHAGE LOGIN
- Réduction de la hauteur du panneau de connexion sur ordinateur.
- Logo, marges, champs et raccourcis mieux proportionnés.
- Copyright replacé sous le panneau pour éviter le chevauchement.
- Défilement vertical propre sur les écrans bas et les téléphones.
- Mise en page adaptée aux écrans 16:9 et aux écrans d'ordinateur plus hauts.
- Le bouton Installer reste disponible ; l'installation PWA exige HTTPS ou localhost.


V1.0.7 – OPTIMISATION MOBILE
- Formulaire adapté aux petits écrans Android et iPhone.
- Suppression du débordement horizontal.
- Champs et bouton de connexion dimensionnés pour le tactile.
- Raccourcis affichés en grille 2 colonnes sur téléphone.
- Défilement vertical activé pour les écrans courts.
- Marges tenant compte des zones de sécurité des téléphones.
- La version ordinateur V1.0.6 est conservée.


V1.0.8 – CORRECTIONS (audit)
- Structure à plat conservée (aucun sous-dossier) : tous les fichiers sont dans le même dossier et les chemins du code ont été alignés.
- Icônes PWA 192/512 px (+ maskable) ajoutées : requises pour l'installation Chrome/Android.
- Service worker : installation tolérante, stratégie réseau d'abord (les mises à jour arrivent), cache de secours hors ligne, SDK Firebase non interceptés.
- Bouton de déconnexion (clic sur le profil en haut à droite) ; le mot de passe saisi est effacé après connexion/déconnexion.
- Échappement HTML des données affichées dans les tableaux (prévention XSS avant branchement à Firestore).
- firebase-config.example.js aligné sur le format réellement utilisé ; firebase.json ajouté (hébergement + règles).
- Champ de connexion : « Adresse e-mail » (Firebase n'accepte pas de nom d'utilisateur simple).


V1.0.9 – RÔLES + PARC MACHINES CONNECTÉ À FIRESTORE
- Rôles : admin, manager (responsable maintenance), technician. Le rôle est lu dans Firestore, document users/{uid}, champ "role".
  Un compte sans rôle est refusé à la connexion.
- Droits : technicien = lecture seule du parc, sans accès à Administration et aux rapports ;
  responsable = ajout/modification, sans Administration ; admin = tout, y compris la suppression.
- Module Parc machines : liste en temps réel, ajout, modification, suppression, recherche, export CSV (Excel).
- Tableau de bord : parc total, états, disponibilité, répartition par catégorie et « État du parc » calculés depuis Firestore.
  Les autres blocs restent des données de démonstration (mention « démo »).
- firestore.rules : règles par rôle (users, equipment) ; tout le reste reste fermé. storage.rules inchangé (fermé).

CRÉER LE PREMIER ADMINISTRATEUR (à faire une seule fois)
1. Console Firebase > Authentication > Utilisateurs : créer le compte (e-mail + mot de passe) et copier son UID.
2. Console Firebase > Firestore Database : créer (mode production) si ce n'est pas fait.
3. Créer la collection "users", document dont l'ID est l'UID copié, avec le champ role (string) = admin.
4. Déployer les règles : firebase deploy --only firestore:rules   (ou copier firestore.rules dans l'onglet Règles de la console).
5. Pour les autres utilisateurs : créer le compte dans Authentication, puis ajouter users/{uid} avec role = manager ou technician.


V1.1.0 – PANNES ET ORDRES DE TRAVAIL CONNECTÉS À FIRESTORE
- Pannes (collection "breakdowns") : référence automatique PAN-AAAA-0001, machine choisie dans le parc, priorité, statut, diagnostic.
  Tout le personnel (technicien inclus) peut déclarer et mettre à jour ; suppression réservée à l'admin.
- Ordres de travail (collection "workorders") : référence automatique OT-AAAA-0001, type, responsable, échéance, statut.
  Création/modification : admin et responsable. Un technicien peut seulement changer le statut et les notes (imposé aussi par les règles).
- Filtre par statut, recherche, export CSV sur les deux modules.
- La numérotation utilise la collection "counters" (documents "breakdowns" et "workorders"), créée automatiquement.
- Les règles firestore.rules ont changé : REDÉPLOYER (firebase deploy --only firestore:rules).
- Limite connue : déclarer une panne ne change pas encore l'état de la machine dans le parc (à relier à l'étape suivante).


V1.2.0 – PARAMÈTRES DU SYSTÈME (gestion des utilisateurs)
- Seul le PREMIER ADMINISTRATEUR se crée à la main dans Firestore (users/<UID> avec role = admin). Voir les étapes ci-dessus.
- Tous les autres comptes se créent dans le menu « Paramètres du système » (réservé à l'admin) : nom, e-mail, mot de passe initial, rôle.
  Le compte est créé dans Firebase Authentication ET dans Firestore (users/<UID>) en une seule action ; l'admin reste connecté.
- Dans la même page : changer le rôle, désactiver/réactiver un compte (un compte désactivé ne peut plus entrer), envoyer un e-mail de réinitialisation du mot de passe.
- Un admin ne peut pas se désactiver, changer son propre rôle ni supprimer son profil (garde-fou aussi dans firestore.rules).
- Le profil du premier admin se complète automatiquement (e-mail, nom) à sa première connexion.
- Prérequis : Authentication > Méthode de connexion > E-mail/Mot de passe activé.
- Les règles ont changé : REDÉPLOYER firestore.rules.
