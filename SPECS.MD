# Spécifications — Chachoux

## Objectif

Application web privée, adaptée aux téléphones et partageable entre deux parents, pour consigner les soins quotidiens de leur bébé. Elle doit être rapide à utiliser, notamment la nuit, et pouvoir être ajoutée à l’écran d’accueil.

## Comptes et partage

- Deux comptes personnels associés à un espace familial commun au moyen d’un code d’invitation à usage unique ; les événements et les réglages partagés sont visibles par les deux parents.
- Connexion individuelle par lien envoyé par e-mail.
- Chaque événement indique la personne qui l’a enregistré. Les données se synchronisent entre les appareils.
- Afficher clairement les états de connexion et de synchronisation ; ne pas présenter une modification non synchronisée comme disponible sur l’autre appareil.

## Fonctionnalités

### Biberons

- Le formulaire de biberon propose **120 ml** bus et l’heure actuelle par défaut. Les boutons « − » et « + » ajustent la quantité par pas de **10 ml** avant confirmation ; la confirmation enregistre le biberon.
- La quantité par défaut est configurable et partagée ; sa modification ne change pas les événements passés.
- La quantité et l’heure d’un événement sont modifiables. Des boutons « − » et « + » permettent d’ajuster rapidement la quantité.
- L’accueil affiche le temps écoulé depuis le dernier biberon et la quantité totale bue aujourd’hui.
- Permettre l’annulation rapide après ajout.

### Vitamine D

- Enregistrer les prises de vitamine D avec la date, l’heure et la personne ayant enregistré la prise, sans demander de nom ni de dose. Les anciens médicaments et prises de vitamine D restent accessibles.
- L’application est un carnet de suivi : elle ne calcule pas de dose et ne formule pas de recommandation médicale.
- Pas de notification de rappel ni d’avertissement de doublon demandé pour la vitamine D.

### Bains

- Enregistrer le jour du bain et afficher la date ou le temps écoulé depuis le dernier bain.
- Afficher un indicateur sur l’accueil si le dernier bain remonte à plus de trois jours ; aucune notification de rappel.

### Couches

- Enregistrer un pipi, un caca ou les deux, avec l’heure.
- Précisions facultatives : selles liquides, dures ou abondantes. Les anciennes précisions sur les pipis et les notes déjà enregistrées restent accessibles dans l’historique et l’export.
- Afficher le temps écoulé depuis les dernières selles.

### Tableau de bord et historique

- Afficher d’un coup d’œil le lait du jour, les dernières selles et le dernier bain, ainsi que le temps depuis le dernier biberon.
- Comparer le lait et les selles à des repères personnalisés définis avec un professionnel de santé. Sans seuil configuré, afficher « repère non configuré » ; ne pas utiliser de fourchette universelle ni présenter l’indicateur comme un diagnostic.
- Les repères configurables sont un minimum et un maximum de lait par jour et un délai maximal depuis les dernières selles. Pour un nouvel espace, les limites de lait sont par défaut de 800 et 1 200 ml par jour. Ces valeurs restent facultatives et doivent être adaptées avec un professionnel de santé.
- Afficher les événements récents et proposer un historique complet ; les événements peuvent être corrigés ou supprimés.
- Autoriser l’export de tout l’historique au format CSV pour le partager avec un professionnel de santé.
- Préremplir la date et l’heure actuelles ; permettre leur correction pour une saisie tardive.

## UX et direction visuelle

- Interface mobile utilisable à une main, avec actions fréquentes accessibles depuis l’accueil et cibles tactiles confortables.
- Navigation proposée : **Accueil · Historique · Réglages**.
- Direction inspirée de Nothing : palette noir, blanc cassé et gris, avec des accents rouges parcimonieux ; grille rigoureuse, contours fins, icônes simples et typographie nette.
- Utiliser une typographie ou des détails en matrice de points pour des titres ou chiffres courts, en conservant une excellente lisibilité pour les informations essentielles.
- Thèmes clair et sombre suivant automatiquement le réglage du téléphone. États exprimés par du texte, pas uniquement par une couleur. Animations discrètes respectant la préférence de réduction des mouvements.
- L’accueil met en avant le temps depuis le dernier biberon, les quatre indicateurs, les actions rapides et l’activité récente. L’heure et la quantité du dernier biberon n’ont pas besoin d’être mises en avant sur l’accueil.
- Un ajout donne un retour visible et offre une annulation rapide. Un statut explicite indique si la connexion ou la synchronisation pose problème.

## Sécurité et technique

- Utiliser le projet Supabase existant « chachoux » pour l’authentification, la base de données et la synchronisation. Héberger l’interface sur GitHub Pages à partir du dépôt public ; configurer les URL de redirection des liens de connexion lorsque l’adresse du site sera connue.
- Comptes individuels, accès limité aux membres de l’espace familial et règles d’autorisation vérifiées côté base pour chaque lecture et écriture. Chiffrement des échanges en HTTPS ; secrets privilégiés conservés côté serveur.
- Collecter le minimum de données personnelles nécessaire. Viser une conservation des sauvegardes de 30 jours, sous réserve des possibilités et du coût Supabase ; définir le mécanisme retenu et tester la restauration ainsi que les règles d’accès.
- Hors connexion, enregistrer les nouveaux événements sur le téléphone et les synchroniser au retour du réseau. Afficher les événements en attente et les erreurs. En cas de corrections contradictoires d’un même événement, signaler le conflit et demander à l’utilisateur de choisir la version à conserver ; ne pas écraser silencieusement une correction. La protection du stockage local et le traitement des échecs restent à préciser et à tester, particulièrement pour les médicaments.
- Utiliser le fuseau horaire de chaque téléphone pour déterminer « aujourd’hui » et afficher le délai depuis le bain ; deux téléphones dans des fuseaux différents peuvent donc afficher des journées différentes.
- Prévoir une procédure administrateur documentée pour demander la suppression définitive des données familiales, y compris les modalités applicables aux sauvegardes. Le propriétaire du projet Supabase traite ces demandes.

## Hors périmètre retenu

Notifications de rappel ; statistiques sur plusieurs jours ; recherche ou filtres dans l’historique ; suivi du poids, de la taille ou du sommeil ; type de lait ; ajout d’une personne de confiance ; journal de notes libres général ; historique des corrections visible ; suppression de toutes les données depuis les réglages ; choix d’une période d’export.

## Points à préciser

- Valeurs des seuils personnalisés pour le lait et les selles, à établir avec un professionnel de santé.
- Mécanisme de sauvegarde permettant de viser 30 jours, coût éventuel et modalités opérationnelles de la procédure de suppression, y compris pour les sauvegardes.
- Détails de résolution des conflits, sécurité du stockage local et comportement en cas d’échec de synchronisation.
- Configuration et test de l’envoi des e-mails de connexion et des URL de redirection après création du site GitHub Pages.
