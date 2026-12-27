// Réglages : variables d'environnement, ou fichier .env (voir .env.example). PORT, WSS_PORT, SELF_URL, DATABASE_URL et
// ETERNALTWIN_* sont écrites par Katal, l'outil de mise en ligne d'Eternaltwin.
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const TIMEZONE = 'Europe/Paris';
const AUTHOR = '6969408d-8faa-4884-b1d1-7bf9a3b7bff0';
const DEV_SECRET = 'dev_secret';

const file = path.join(ROOT, '.env');
if (fs.existsSync(file)) process.loadEnvFile(file);

const die = msg => {
	console.error('Snake : ' + msg);
	process.exit(1);
};
const env = (name, fallback) => process.env[name] || fallback || die(`${name} est obligatoire (voir .env.example).`);
const envUrl = (name, fallback) => {
	const v = env(name, fallback);
	if (!/^https?:$/.test(URL.parse(v)?.protocol)) die(`${name} : adresse http(s) attendue.`);
	return v.replace(/\/+$/, '') + '/';
};

export const PORT = Number(env('PORT', '8080'));
export const WSS_PORT = Number(process.env.WSS_PORT) || PORT;
export const HOST = env('HOST', '127.0.0.1');
export const SITE = envUrl('SELF_URL');
export const { origin: ORIGIN, pathname: BASE } = new URL(SITE);
export const SECURE = SITE.startsWith('https:');
export const DATABASE_URL = env('DATABASE_URL');

const uri = envUrl('ETERNALTWIN_URL');
export const ETERNALTWIN = {
	uri, api: envUrl('SNAKE_ETWIN_API', uri), callback: SITE + 'auth/etwin',
	client: env('ETERNALTWIN_CLIENT_ID'), secret: env('ETERNALTWIN_CLIENT_SECRET'),
	forum: process.env.SNAKE_ETWIN_FORUM || null, friends: process.env.SNAKE_ETWIN_FRIENDS === '1',
};
if (ETERNALTWIN.forum && !/^([a-z_][a-z0-9_]{0,31}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.test(ETERNALTWIN.forum)) die('SNAKE_ETWIN_FORUM : clé ou id d\'une section du forum d\'Eternaltwin attendu.');
const test = ETERNALTWIN.secret === DEV_SECRET;
if (test && SECURE) die('le secret Eternaltwin de développement est refusé en https.');

// En ligne, chacun choisit son nom : seuls les ids prouvent quelque chose. Avec l'Eternaltwin de test, un nom suffit.
const admins = env('SNAKE_ADMINS', AUTHOR).toLowerCase().split(',').map(x => x.trim()).filter(x => x && x !== 'aucun');
if (!test && !admins.every(x => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x))) die('SNAKE_ADMINS : ids Eternaltwin attendus, séparés par des virgules.');
export const adminFromEnv = (id, name) => admins.includes(id) || test && admins.includes(name.toLowerCase());
