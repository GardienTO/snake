# Mettre Snake en ligne

Un seul serveur **Node.js** sert les pages, l'API et les tournois en direct (WebSocket). Les données sont dans
**PostgreSQL**, rien n'est gardé sur le disque. Les joueurs se connectent avec **Eternaltwin**, et seulement ainsi : le
serveur refuse de démarrer sans application Eternaltwin.

Il faut **Node.js 22.12+**, **PostgreSQL 14+** et, devant, un serveur web pour HTTPS. `compose.yaml` ne sert qu'au
développement.

## Sur Eternaltwin

Katal, l'outil de mise en ligne d'Eternaltwin, fait tout lui-même : `npm ci`, `npm run build`, `npm run db:sync` avec le
compte propriétaire de la base, puis `build/index.mjs` avec un compte qui ne peut que lire et écrire les données. Il écrit
aussi `.env` : ports, adresse, base et connexion Eternaltwin.

Il reste à demander à un administrateur d'Eternaltwin :

- une application `snake`, avec `https://<jeu>/auth/etwin` comme adresse de retour et la permission `base` ;
- un canal avec `ssr = true`, `node = "22.x"` et un `wss_port`, et dans son `environment` :

| Variable | Valeur |
|---|---|
| `HOST` | `::1`, où nginx cherche le serveur |
| `WSS_PORT` | le `wss_port` du canal, où nginx relaie `/ws` |
| `SNAKE_ADMINS` | facultatif : ids Eternaltwin des administrateurs, séparés par des virgules. Sans elle, le compte de l'auteur du portage ; `aucun` : personne |

## Partager le forum avec Eternaltwin

Facultatif : sans ce réglage, le forum reste propre au site. Une fois relié, il montre la section de Snake du forum
d'Eternaltwin, et les joueurs y écrivent en leur nom, d'ici ou de là-bas. À faire dans cet ordre :

1. demander à Eternaltwin une section pour Snake, et la permission `forum:write` pour l'application (avant l'étape 2 : sinon
   toutes les connexions sont refusées) ;
2. mettre la clé de la section dans `SNAKE_ETWIN_FORUM`, puis relancer le serveur.

Les joueurs déjà connectés se reconnectent une fois pour pouvoir écrire. Les anciens sujets restent lisibles ; la première
réponse à l'un d'eux crée sa suite chez Eternaltwin. La modération des messages partagés se fait là-bas. Pour revenir en
arrière, vider la variable : le forum du site reprend avec les messages déjà recopiés.

## Ailleurs

```sh
npm ci
npm run build            # pages dans public/, serveur dans build/
cp .env.example .env     # puis le remplir
npm run db:sync          # tables de la base
npm prune --omit=dev     # facultatif
npm start
```

**Configuration** : variables d'environnement, ou fichier `.env` à la racine (l'environnement passe avant). Elles sont
vérifiées au démarrage. Liste complète : `.env.example`.

**Serveur web** : il relaie tout au serveur Node. Exemple pour nginx :

```nginx
location / {
	proxy_pass http://127.0.0.1:8080;
	proxy_http_version 1.1;
	proxy_set_header Host $host;
	proxy_set_header X-Forwarded-For $remote_addr;
	proxy_set_header Upgrade $http_upgrade;
	proxy_set_header Connection "upgrade";
	proxy_read_timeout 600s;
}
```

`proxy_read_timeout` doit rester long : l'arbitre peut mettre plusieurs minutes à rejouer une très longue partie. Le site
peut être dans un sous-dossier : `SELF_URL=https://example.com/snake`, en relayant ce chemin tel quel.

**Un seul processus par base** : les tournois en cours sont tenus en mémoire, et recopiés en base pour survivre à un
redémarrage.

## Mettre à jour

Reprendre `npm ci`, `npm run build` et `npm run db:sync`, puis relancer le serveur. `db:sync` ajoute ce qui manque et ne
supprime rien ; le serveur refuse de démarrer si le schéma n'est pas à jour.

## Sauvegarder

```sh
pg_dump -Fc "$DATABASE_URL" > snake.dump
```
