<p align="center"><img src="assets/img/clublab-logo.png" alt="ClubLab" width="420"></p>

# ClubLab EPT — gestion des clubs de l'École Polytechnique de Tunisie

Site web pour gérer les **clubs**, leurs **membres**, leurs **activités** et les **présences**, avec un accès protégé par **jeton de sécurité**.

- **Frontend** : site statique (HTML/CSS/JS, sans build) hébergé sur **GitHub Pages**.
- **Backend** : **Google Apps Script** déployé en application Web (API JSON).
- **Base de données** : un **Google Sheet** (une feuille par table).

Le design reprend l'idée d'un bureau d'atelier (FabLab) : un tapis de découpe **indigo** où l'on « pose » clubs, membres et activités, sur un fond **beige** quadrillé, avec une navigation par étapes en bas et un panneau de liste à droite.

```
 Navigateur (GitHub Pages)                Google Apps Script                 Google Sheet
 ┌──────────────────────────┐  POST JSON  ┌──────────────────────────┐       ┌───────────────┐
 │ index.html + assets/     │ ──────────► │ doPost → route_()        │ ────► │ Clubs         │
 │  · saisie du jeton       │ text/plain  │  · vérif. session HMAC   │       │ Membres       │
 │  · session (sessionStor.)│ ◄────────── │  · contrôle des rôles    │ ◄──── │ Activites     │
 │  · bureau + panneau      │    JSON     │  · validation + verrou   │       │ Participations│
 └──────────────────────────┘             │  · journal d'audit       │       │ Tokens (hash) │
                                          └──────────────────────────┘       │ Journal       │
                                           Propriétés du script :            └───────────────┘
                                           HMAC_SECRET, TOKEN_PEPPER
```

## Structure du dépôt

```
ept-clublab/
├── index.html               Page unique (connexion + application)
├── assets/
│   ├── css/style.css        Thème indigo / beige
│   └── js/
│       ├── config.js        ← URL de l'API à renseigner
│       ├── api.js           Client de l'API (session, erreurs, délai)
│       ├── mock.js          Backend simulé pour le mode démo
│       └── app.js           Interface : étapes, bureau, formulaires
├── apps-script/
│   ├── Code.gs              API, sécurité, accès au Sheet, menu d'installation
│   └── appsscript.json      Manifeste (fuseau Africa/Tunis, application Web)
├── .clasp.json.example      Pour déployer le script en ligne de commande (optionnel)
└── .nojekyll
```

## Installation (≈ 15 minutes)

### 1. Créer le Google Sheet et le script

1. Créez un Google Sheet vide, par exemple **« ClubLab EPT — Base »**. Ne le partagez qu'avec les administrateurs.
2. Menu **Extensions → Apps Script**.
3. Remplacez le contenu de `Code.gs` par celui de `apps-script/Code.gs`.
4. Dans **Paramètres du projet**, cochez « Afficher le fichier manifeste », puis collez `apps-script/appsscript.json` dans `appsscript.json`.
5. Enregistrez et rechargez le Sheet : un menu **ClubLab** apparaît.

### 2. Initialiser la base et créer le premier jeton

1. **ClubLab → 1 · Initialiser la base** : crée les 6 feuilles, leurs en-têtes et deux secrets aléatoires (`HMAC_SECRET`, `TOKEN_PEPPER`) dans les Propriétés du script. Google demande l'autorisation la première fois.
2. **ClubLab → 2 · Créer un jeton administrateur** : le jeton (`EPT-XXXXXX-XXXXXX-XXXXXX-XXXXXX`) s'affiche **une seule fois**. Copiez-le dans un gestionnaire de mots de passe.
3. Facultatif : **Charger des données de démonstration**.

### 3. Déployer l'API

1. Dans l'éditeur Apps Script : **Déployer → Nouveau déploiement → Application Web**.
2. *Exécuter en tant que* : **Moi**. *Qui a accès* : **Tout le monde**. Le jeton remplace la connexion Google, ce qui permet aux membres sans compte Google de l'école de se connecter.
3. Copiez l'URL qui se termine par `/exec`.

> Pour publier une modification du code sans changer l'URL : **Déployer → Gérer les déploiements → ✏️ → Version : Nouvelle version**.

### 4. Publier le site sur GitHub Pages

1. Créez un dépôt, par exemple `ept-clublab`, et poussez-y ce dossier :
   ```bash
   git init && git add . && git commit -m "ClubLab EPT : première version"
   git branch -M main
   git remote add origin https://github.com/<votre-compte>/ept-clublab.git
   git push -u origin main
   ```
2. Dans `assets/js/config.js`, collez l'URL `/exec` dans `API_URL`, puis faites un commit et un push.
3. Sur GitHub : **Settings → Pages → Source : Deploy from a branch → main / (root)**.
4. Le site est en ligne sur `https://<votre-compte>.github.io/ept-clublab/`.

Tant que `API_URL` est vide, le site tourne en **mode démonstration** : les données sont fictives et restent dans le navigateur. Jetons d'essai : `EPT-DEMO-ADMIN-2026`, `EPT-DEMO-ROBO-2026`, `EPT-DEMO-LECTURE-2026`.

### 5. Distribuer les accès

Depuis le site, avec un jeton admin : étape **06 · Sécurité → + Jeton**. Choisissez le rôle, le club et une date d'expiration (conseillé : fin de mandat du bureau). Envoyez le jeton par un canal privé, jamais dans un groupe public.

| Rôle | Peut voir | Peut modifier |
|---|---|---|
| `admin` | Tout, journal d'audit, jetons | Tout : clubs, membres, activités, présences, jetons |
| `bureau` | Tout | Membres, activités et présences **de son club** ; la fiche de son club |
| `lecteur` | Tout, **sans e-mails ni téléphones** | Rien |

## Modèle de sécurité

| Mesure | Détail |
|---|---|
| Jetons jamais stockés en clair | La feuille `Tokens` ne contient que `SHA-256(poivre + jeton)`. Le poivre est dans les Propriétés du script, hors du Sheet : une fuite du Sheet ne révèle aucun jeton. |
| Jetons à forte entropie | 24 caractères tirés d'un alphabet de 31, soit environ 119 bits. Impossibles à deviner par force brute. |
| Sessions signées | Après connexion, le serveur renvoie `base64(payload).HMAC-SHA256`, valable 8 h. Le jeton lui-même ne repasse plus sur le réseau. |
| Révocation rapide | Chaque requête vérifie que le jeton d'origine est encore actif (cache de 60 s). **Régénérer la clé de session** déconnecte tout le monde d'un coup. |
| Anti-force brute | 5 échecs par navigateur ou 40 échecs au total en 15 minutes verrouillent la connexion. Chaque échec ajoute aussi un délai aléatoire. |
| Comparaisons en temps constant | Empreintes et signatures sont comparées sans sortie anticipée. |
| Contrôle côté serveur | Les rôles et le périmètre du club sont vérifiés dans `Code.gs`. Masquer un bouton dans l'interface n'est qu'un confort, pas une protection. |
| Validation et injection | Les champs sont contrôlés (types, listes, formats, longueurs). Les valeurs commençant par `= + - @` sont neutralisées pour empêcher l'injection de formules. |
| Écritures sérialisées | `LockService` empêche que deux modifications simultanées s'écrasent. |
| Frontend durci | Toute donnée est échappée avant affichage. Une politique CSP n'autorise que les scripts du dépôt et l'API Google. La session est gardée en `sessionStorage` et disparaît à la fermeture de l'onglet. |
| Journal d'audit | Connexions, échecs, créations, modifications, suppressions et révocations sont enregistrés dans la feuille `Journal`. |

**Limites à connaître**
- L'URL `/exec` est publique, et Apps Script ne permet pas de filtrer les origines (CORS). Le jeton est donc la seule barrière : traitez-le comme un mot de passe.
- Apps Script ne transmet pas l'adresse IP. La limitation par navigateur repose sur un identifiant aléatoire, contournable ; le plafond global, lui, ne l'est pas.
- Ne donnez l'accès d'édition au Google Sheet qu'aux administrateurs : tout éditeur peut modifier les données sans passer par l'API.

## Schéma des feuilles

| Feuille | Colonnes |
|---|---|
| `Clubs` | id, nom, sigle, description, couleur, responsable, email, creeLe |
| `Membres` | id, prenom, nom, email, telephone, promo, clubId, fonction, statut, cotisation, dateAdhesion |
| `Activites` | id, clubId, titre, type, date, heureDebut, heureFin, lieu, description, statut, capacite |
| `Participations` | id, activiteId, membreId, statut (inscrit / présent / absent), majLe |
| `Tokens` | id, libelle, hash, role, clubId, expireLe, actif, creeLe, dernierUsage |
| `Journal` | horodatage, utilisateur, role, action, cible, details |

Les colonnes sont au format texte brut : les dates sont stockées en `AAAA-MM-JJ` et les heures en `HH:MM`, sans conversion automatique par Sheets.

## API

Une seule URL, en `POST`, avec un corps JSON envoyé en `Content-Type: text/plain`. Ce format évite la requête de pré-vol CORS, qu'Apps Script ne sait pas traiter.

```json
{ "action": "membres.save", "session": "<session>", "client": "<id navigateur>", "payload": { "prenom": "Ines", "nom": "Haddad", "clubId": "CLB-ROBO" } }
```

Réponse : `{ "ok": true, "data": … }` ou `{ "ok": false, "error": "CODE", "message": "…" }`.

| Action | Rôle minimal | Payload |
|---|---|---|
| `auth.login` | public | `{ accessToken }` → `{ session, user }` |
| `auth.me` | tous | — |
| `data.bootstrap` | tous | — → clubs, membres, activités, participations, listes |
| `clubs.save` / `membres.save` / `activites.save` | bureau (admin pour créer un club) | objet ; avec `id`, c'est une **mise à jour partielle** |
| `clubs.delete` | admin | `{ id }` (refusé si le club n'est pas vide) |
| `membres.delete` / `activites.delete` | bureau | `{ id }` (supprime aussi les présences liées) |
| `presences.set` | bureau | `{ activiteId, membreId, statut }` (`""` = désinscrire) |
| `tokens.list` / `tokens.create` / `tokens.revoke` | admin | `{ libelle, role, clubId, expireLe }` / `{ id }` |
| `journal.list` | admin | — (300 dernières entrées) |

Codes d'erreur : `JETON`, `VERROU`, `SESSION` (le site renvoie alors à l'écran de connexion), `INTERDIT`, `VALIDATION`, `INTROUVABLE`, `OCCUPE`, `CONFIG`.

## Déploiement du script en ligne de commande (optionnel)

```bash
npm i -g @google/clasp && clasp login
cp .clasp.json.example .clasp.json   # renseignez scriptId (Paramètres du projet Apps Script)
clasp push                           # envoie apps-script/ vers le projet
```

## Personnalisation

- **Couleurs** : variables en tête de `assets/css/style.css` (`--indigo-*`, `--beige-*`, `--sand`).
- **Mode sombre** : bouton soleil / lune dans l'en-tête (mémorisé par navigateur, suit le thème du système par défaut). Couleurs sombres dans le bloc `:root[data-theme="dark"]`.
- **Recherche rapide** : <kbd>Ctrl</kbd>+<kbd>K</kbd> (ou <kbd>/</kbd>) ouvre une palette qui cherche dans les clubs, membres, activités, étapes et commandes.
- **Logos et photos** : dans `assets/img/` (sources et licences dans `assets/img/CREDITS.md`). Un club reçoit automatiquement un logo / une photo si son sigle ou son nom contient `ACM`, `IEEE`, `PMI`, `robo`, `data` ou `dessin` (table `VISUALS` dans `assets/js/app.js`). Remplacez les photos d'illustration par de vraies photos des clubs en gardant les mêmes noms de fichiers.
- **Fonctions, types d'activité, statuts** : objet `ENUMS` dans `Code.gs`. Le frontend les lit à la connexion ; reproduisez la modification dans `mock.js` pour la démo.
- **Durée de session, seuils anti-force brute** : objet `CFG` dans `Code.gs`.
- **Script non lié au Sheet** : ajoutez la propriété `SHEET_ID` et remplacez, dans le manifeste, la portée `spreadsheets.currentonly` par `https://www.googleapis.com/auth/spreadsheets`.

## Assistant IA (Gemini)

Cliquer sur le logo rotatif (en haut à gauche) ouvre l'assistant : il connaît le fonctionnement de ClubLab, lit un résumé des données (sans e-mail ni téléphone) et analyse les images (affiche, feuille de présence…). On peut joindre, coller ou glisser-déposer jusqu'à 3 images par message.

La clé Gemini **ne doit jamais être mise dans le dépôt** (il est public) : elle reste dans les Propriétés du script Apps Script.

1. Dans l'éditeur Apps Script, remplacez `Code.gs` et `appsscript.json` par les versions du dépôt (le manifeste ajoute l'autorisation `script.external_request`, nécessaire pour appeler Gemini).
2. Dans le Google Sheet : menu **ClubLab › Configurer l'assistant (clé Gemini)…** et collez la clé (ou *Paramètres du projet › Propriétés du script* : `GEMINI_API_KEY`). Optionnel : `GEMINI_MODEL` pour forcer un modèle (par défaut `gemini-3.5-flash`, avec repli automatique).
3. Lancez une fonction une fois depuis l'éditeur (par exemple `setup`) pour accepter la nouvelle autorisation.
4. **Déployer › Gérer les déploiements › modifier › Version : Nouvelle version › Déployer** : l'URL `/exec` ne change pas.

Limites : 30 questions par jeton toutes les 10 minutes, 4 images max par conversation. En mode démonstration, l'assistant donne des réponses simulées sans appeler Gemini.

## Mise à jour du site

Après toute modification d'un fichier de `assets/css` ou `assets/js`, lancez `python tools/cache-bust.py` avant le commit : il ajoute un numéro de version aux adresses des fichiers dans `index.html`, pour que les navigateurs ne mélangent pas une nouvelle page avec d'anciens fichiers gardés en cache.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| « Impossible de joindre l'API » | `API_URL` incorrecte, ou déploiement non accessible à « Tout le monde ». |
| « Secret … absent : exécutez setup() » | L'étape 2.1 n'a pas été faite. |
| Les modifications du code ne s'appliquent pas | Vous avez modifié le code sans publier de **nouvelle version** du déploiement. |
| « Accès révoqué » juste après une révocation | Comportement normal : le jeton est coupé en moins de 60 s. |
