# Chachoux

[Carnet sur GitHub Pages](https://blebrun001.github.io/Chachoux/) · [Cadrage](SPECS.MD)

Le carnet familial est préparé pour les deux parents. Chacun ouvre l’application sur son téléphone, indique son adresse autorisée et ouvre le lien reçu par e-mail. À la première connexion confirmée, son compte rejoint automatiquement le carnet, sans code à saisir.

L’accès aux carnets est réservé aux adresses confirmées inscrites par l’administrateur dans `carnet.allowed_emails`. Cette liste privée est configurée directement dans Supabase, sans adresse dans le dépôt. Le hook Auth « Before User Created » utilise la même liste pour refuser les nouvelles inscriptions non autorisées.

Pour installer le carnet, utiliser « Ajouter à l’écran d’accueil » dans le menu du navigateur. Sur iPhone, passer par Partager. Le navigateur et l’application installée peuvent avoir des sessions séparées. Ouvrir le lien dans le contexte où le carnet sera utilisé. Attendre la première synchronisation en ligne avant une utilisation hors connexion.

## Exploitation

- Node 22 récent, puis `npm ci`, `npm test`, `npm run build` et `npm run preview`. Ouvrir http://localhost:4173/Chachoux/. Pour les essais mobiles, installer Chromium avec `npx playwright install chromium`, puis exécuter `npm run mobile` et `EXPIRY=1 npm run mobile` pendant la prévisualisation. Ces essais utilisent un service simulé, y compris une erreur HTTP 400 volontaire.
- Le workflow publie uniquement dist depuis main. La clé publique Supabase identifie le projet. Ne jamais placer de secret, sauvegarde, CSV ni adresse familiale dans le dépôt. Les autres sites servis sur la même origine GitHub Pages partagent le stockage du navigateur. N’y publier que du code de confiance.
- Sur un nouveau projet Supabase, appliquer les migrations dans l’ordre avec les extensions pgcrypto et pg_cron disponibles. Sur le projet Chachoux, elles sont déjà appliquées. Vérifier la configuration Auth, fournisseur e-mail activé, confirmation obligatoire, modèle de confirmation et de lien magique contenant le lien Supabase. Dans URL Configuration, mettre https://blebrun001.github.io/Chachoux/ comme Site URL et comme redirection exacte. Aucun joker. Vérifier les liens sur les deux appareils. Le [serveur e-mail par défaut](https://supabase.com/docs/guides/auth/auth-smtp) limite les destinataires à l’équipe du projet. Configurer un SMTP dédié pour les autres adresses, sans donner aux parents de droits d’administration.
- Sur un nouveau projet, renseigner séparément les adresses autorisées en minuscules dans `carnet.allowed_emails` avec un accès administrateur privé ; la table est vide par défaut et refuse alors tout accès. Ne pas inscrire d’adresses personnelles dans les migrations ou le dépôt.
- Pour le rattachement automatique, créer le carnet puis configurer, avec un accès administrateur privé, les adresses autorisées, les prénoms et les places dans `carnet.assigned_members`. Ces données ne figurent pas dans les migrations. Un compte confirmé est rattaché à sa première lecture.
- Dans Auth Hooks, activer « Before User Created » avec la fonction Postgres `public.restrict_signup` ; la migration crée la fonction mais n’active pas le hook. Tester ensuite une inscription avec une adresse de test non autorisée.
- Tests SQL avec le rôle postgres dans l’éditeur SQL. Encadrer tout le fichier tests/access.sql entre `begin;` et `rollback;` dans une seule exécution. Le test exige le résultat ok et annule les comptes fictifs, les mutations et la restauration. Les tables du schéma carnet refusent tout accès direct, RLS sans politique permissive. Seule la RPC chachoux est ouverte au rôle authenticated. Elle vérifie l’identité, la confirmation du compte et la famille côté serveur.

## Synchronisation

L’application interroge la révision au retour du réseau, à la reprise et toutes les 15 secondes au premier plan. La version d’un soin protège les modifications, y compris les suppressions. Un conflit présente les deux versions. Seul un choix explicite relance la modification locale ou l’abandonne. Un conflit de réglages nécessite de rouvrir l’écran pour reprendre les dernières valeurs. Les repères sont initialement vides. Les dates civiles du téléphone déterminent le jour et le nombre de jours depuis le bain.

Le cache et la file sont chiffrés en AES-GCM dans IndexedDB, avec une clé non exportable par compte conservée dans ce même navigateur. Ce dispositif ne protège pas contre un appareil déverrouillé, un script de même origine ou un compte navigateur compromis. La session Supabase reste dans le stockage du navigateur. Verrouiller le téléphone. La déconnexion explicite efface le coffre du compte après synchronisation. Une expiration peut nécessiter un nouveau lien sur le même appareil et le même compte.

En cas d’erreur, conserver le navigateur et son stockage, rouvrir en ligne et utiliser Réessayer. Contrôler l’historique sur les deux appareils avant de ressaisir un événement, notamment une prise de médicament. Une éviction du stockage ou la perte du téléphone peut faire perdre les saisies non envoyées. Le CSV est en clair, avec une colonne État pour les saisies en attente. Protéger les copies et les supprimer après utilisation.

## Sauvegarde et restauration par le propriétaire

La tâche chachoux-backup exécute carnet.backup() à 02 h 10 UTC. Chaque instantané contient les soins actifs et les réglages. La purge quotidienne garde les 30 derniers jours. Les comptes, les invitations et les saisies restées locales sont exclus. Cette solution utilise le stockage du projet sans abonnement supplémentaire activé. Surveiller les quotas et la taille de carnet.snapshots. Elle ne couvre ni une perte complète du projet ni les modifications intervenues entre deux captures.

Vérifier régulièrement les dernières exécutions et la couverture dans l’éditeur SQL.

```sql
select status, start_time, return_message from cron.job_run_details
where jobid=(select jobid from cron.job where jobname='chachoux-backup')
order by start_time desc limit 10;
select min(day), max(day), pg_size_pretty(pg_total_relation_size('carnet.snapshots'))
from carnet.snapshots;
```

Après avoir vérifié la demande et les identifiants de famille et de soin en privé, examiner la capture choisie. Dans une transaction, appeler `select carnet.restore_event(id_famille, jour, id_soin)` avec les UUID et la date concernés, contrôler la ligne puis valider ou annuler. Répéter uniquement pour les soins demandés. Pour restaurer les réglages, recopier settings depuis la même famille et la date retenue dans carnet.families en incrémentant revision. Vérifier la synchronisation sur les appareils. Ne jamais publier les résultats dans une issue.

## Suppression définitive

1. Un parent demande la suppression au propriétaire du projet Supabase par un canal privé depuis son adresse de connexion. Le propriétaire vérifie son identité, la famille concernée et le périmètre avec les parents. Préciser que l’espace commun et les sauvegardes applicatives disparaîtront pour les deux comptes.
2. Fermer les sessions, effacer les données du site sur chaque appareil et détruire les exports. Le propriétaire relève en privé les deux identifiants Auth et l’UUID familial. Révoquer les sessions avant la suppression des comptes.
3. Dans une transaction administrateur, verrouiller la ligne de la famille identifiée, vérifier les membres et supprimer uniquement cette ligne de carnet.families. Les clés étrangères suppriment membres, soins, invitations et instantanés associés. Contrôler leur absence avant validation. Supprimer définitivement les comptes correspondants dans Supabase Auth et vérifier la disparition des identifiants.
4. Confirmer le traitement aux parents. Les éventuelles sauvegardes d’infrastructure Supabase suivent la rétention du forfait en vigueur, à contrôler dans Database Backups. Communiquer l’échéance réelle, ne pas promettre un effacement immédiat des copies opérateur. En cas de restauration globale, réappliquer les suppressions avant réouverture et ne conserver les identifiants nécessaires à ce contrôle que jusqu’à expiration des copies. Les appareils déconnectés et CSV privés ne peuvent pas être effacés à distance.
