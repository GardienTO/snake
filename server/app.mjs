import express from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { BASE, ORIGIN, SECURE } from './config.mjs';
import { db } from './core/db.mjs';
import { HttpError } from './core/errors.mjs';
import { limitAddress } from './core/limits.mjs';
import { COOKIE, extendSession, readSession } from './core/session.mjs';
import { apiRoutes } from './routes/api.mjs';
import { siteRoutes } from './routes/site.mjs';

const SECURITY_HEADERS = {
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'same-origin',
	'X-Frame-Options': 'SAMEORIGIN',
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Resource-Policy': 'same-origin',
	'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; "
		+ `connect-src 'self' ${ORIGIN.replace(/^http/, 'ws')}`,
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const errorPage = msg => '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="darkreader-lock"><meta name="viewport" content="width=device-width"><title>Snake</title>'
	+ '<style>body{font:11pt Verdana,sans-serif;background:#52b31e;color:#fff;text-align:center;padding-top:15vh}a{color:#ffc}</style></head>'
	+ `<body><p>${esc(msg)}</p><p><a href="${esc(BASE)}">Retour à Snake</a></p></body></html>`;

export async function playerOf(req, res) {
	const s = await readSession(req.cookies?.[COOKIE]);
	if (!s?.player) return null;
	if (res) await extendSession(req, res, s);
	const j = await db.one('SELECT * FROM players WHERE id = $1', s.player);
	if (!j || j.banned) return null;
	if (!j.seen_at || Date.now() - new Date(j.seen_at) > 60000) await db.exec('UPDATE players SET seen_at = now() WHERE id = $1', j.id);
	return Object.assign(j, { access: s.data.access, friendsAccess: s.data.friends });
}

export function createApp() {
	const app = express();
	app.disable('x-powered-by');
	app.set('trust proxy', 'loopback, linklocal, uniquelocal');
	app.set('query parser', 'simple');
	app.use((req, res, next) => {
		res.set(SECURITY_HEADERS);
		if (SECURE) res.set('Strict-Transport-Security', 'max-age=15552000');
		next();
	});
	app.use(compression());
	app.use(cookieParser());

	const site = express.Router();
	site.use(async (req, res, next) => {
		if (!/^\/(assets|img)\//.test(req.path)) limitAddress(req);
		if (req.method === 'POST' || req.path.startsWith('/api/')) req.player = await playerOf(req, res);
		next();
	});
	site.use(apiRoutes());
	site.use(siteRoutes(playerOf));
	app.use(BASE, site);
	if (BASE !== '/') app.get('/', (req, res) => res.redirect(BASE));

	app.use((req, res) => { throw new HttpError('Cette page n\'existe pas.', 404); });
	app.use((err, req, res, next) => {
		if (res.headersSent) return next(err);
		// 22… : nombre ou texte que PostgreSQL ne peut pas lire
		const status = err instanceof HttpError || err.status >= 400 && err.status < 500 ? err.status : ['22003', '22P02', '22021'].includes(err.code) ? 400 : 500;
		if (status === 500) console.error('Snake :', err.stack || err);
		const msg = err instanceof HttpError ? err.message : status === 500 ? 'Erreur du serveur.' : 'Requête invalide.';
		res.status(status).set('Cache-Control', 'no-store');
		if (req.method === 'POST' || req.path.startsWith(BASE + 'api/')) res.json({ error: msg });
		else res.type('html').send(errorPage(msg));
	});
	return app;
}
