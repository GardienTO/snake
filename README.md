# Snake — portage sans Flash

Portage non officiel de **Snake** (Motion Twin, Muxxu) : le jeu d'origine traduit de Haxe en JavaScript et dessiné dans un
canvas, avec un serveur Node.js (Express + PostgreSQL). On y joue avec son compte [Eternaltwin](https://eternaltwin.org/).

Arène, 131 cartes, encyclopéfruit (301 fruits), quêtes, boutique, tombola, bazar de Mephistouf, classements avec replays,
tournois à six, fiches des joueurs, forum et administration.

> **Projet de fan, non officiel et non commercial.** Ce portage n'est ni fait, ni soutenu, ni approuvé par Motion Twin,
> qui reste titulaire de Snake.

## Lancer

Avec Docker :

```sh
docker compose up --build
```

puis ouvrir <http://localhost:8080/>. Un Eternaltwin de test démarre avec le site (<http://localhost:50320/>) : se
connecter avec `alice` / `aaaaaaaaaa`, qui est administratrice, ou `bob` / `bbbbbbbbbb`. Si un port est pris, copier
`.env.example` en `.env` et changer `SITE_PORT` ou `ETERNALTWIN_PORT`.

**Sans Docker** : Node.js 22.12+ et PostgreSQL 14+ ; `cp .env.example .env` (le remplir), puis `npm ci`, `npm run build`,
`npm run db:sync` et `npm start`.

**Mise en ligne** : voir [INSTALL.md](INSTALL.md).

**Développement** :

```sh
npm run dev     # serveur lancé depuis server/, relancé à chaque changement
npm run watch   # pages reconstruites à chaque changement
npm test        # tests du jeu, du serveur et des pages construites, sans PostgreSQL ni Docker
```

## Organisation

| Dossier | Contenu |
|---|---|
| `src/*.html`, `src/js/pages/`, `src/css/` | Les pages du site, construites par Vite dans `public/` |
| `src/js/arene/`, `collection/`, `score/`, `fruit/`, `quest/` | Les clients d'origine, traduits de Haxe |
| `src/js/flash/`, `src/js/pix/`, `src/js/mt/` | Le moteur d'affichage qui remplace Flash, et les bibliothèques de Motion Twin |
| `src/js/common/` | Règles et données partagées avec le serveur |
| `server/` | Le serveur : démarrage (`index.mjs`), réglages (`config.mjs`), schéma PostgreSQL (`schema.sql`) |
| `server/controllers/`, `server/routes/` | Connexion Eternaltwin, API et pages |
| `server/core/` | Base de données, sessions, limites de débit |
| `server/game/` | Règles du site : parties, boutique, tournois, forum, commentaires, administration… |
| `build/` | Le serveur construit par `npm run build`, lancé par `npm start` ; pas dans le dépôt |
| `docker/` | Eternaltwin de test, pour `compose.yaml` |

## Scores vérifiés

Le navigateur n'envoie pas un score à croire : le serveur choisit la graine du hasard, reçoit les commandes image par image,
rejoue la partie (`server/game/referee.mjs`) et garde son propre résultat. Le jeu doit donc donner les mêmes nombres partout :
n'utiliser que `Maths` (`src/js/common/maths.js`) pour sin, cos, atan2 et pow, et `Game.me.seed` pour le hasard des règles.

Les commandes arrivent aussi toutes les 10 secondes pendant la partie (`server/game/live.mjs`) : une partie qui ne leur
correspond pas à la fin est refusée, et le rythme de jeu est mesuré par l'horloge du serveur.

`server/game/anticheat.mjs` écarte d'abord les enregistrements impossibles. Les parties douteuses comptent, mais sont signalées
dans l'administration, onglet Parties, « À vérifier », comme chaque nouveau record du site.

Les commandes du joueur changent la suite du hasard (`Rand.mix`) : la graine ne suffit pas à connaître les fruits à venir. Tout
changement qui donnerait une autre partie avec les mêmes commandes doit augmenter `Data.GAME_VERSION` et garder l'ancien calcul
pour les parties déjà jouées : leur version est dans la table `games`.

Une partie que le serveur n'a pas reçue reste dans le navigateur et repart à la prochaine page ouverte (`src/js/common/Unsent.js`).

## Ce qui a été reconstitué

Le serveur et les pages d'origine n'ont jamais été publiés. Ont été choisis pour ce portage :

- les jetons : 300 au départ et un bonus quotidien de 200 ;
- la durée de la phase de jeu d'un tournoi : une heure ;
- la carte du jour de la tombola : peu commune ou rare ;
- le déroulement du marchandage au bazar, à partir des constantes d'origine ;
- le niveau affiché en tournoi, et la section « tous les joueurs » des classements ;
- la fiche du joueur, la page d'aide et le forum, sur le modèle de Muxxu.

Prix, jetons et horaires se règlent dans l'administration. Les groupes et le prix du classement arc-en-ciel ne sont pas repris.

## Licence

Snake, ses graphismes et ses textes sont l'œuvre de [Motion Twin](https://motion-twin.com/), comme les icônes des jeux de rôle du
forum, venues de Hordes, et celles des récompenses, venues de Dinoparc. Le portage est distribué sous
[CC BY-NC-SA 4.0](LICENSE).
