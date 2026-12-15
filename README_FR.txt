ACTI-FORAGE SARL – GMAO PRO V1.0.3 – CONFIGURATION FIREBASE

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
