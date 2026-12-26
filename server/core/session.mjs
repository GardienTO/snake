// Sessions : cookie de 256 bits au hasard, la base n'en garde que l'empreinte
import crypto from 'node:crypto';
import { BASE, SECURE } from '../config.mjs';
import { db } from './db.mjs';

export const COOKIE = 'snake_session';
const DAY = 86400000, LIFETIME = 60 * DAY, LOGIN_LIFETIME = 15 * 60000;
const OPTIONS = { path: BASE, httpOnly: true, sameSite: 'lax', secure: SECURE };
const hash = t => crypto.createHash('sha256').update(t).digest('hex');
const valid = t => typeof t === 'string' && /^[A-Za-z0-9_-]{43}$/.test(t);
const fromNow = ms => new Date(Date.now() + ms).toISOString();

export async function readSession(token) {
	if (!valid(token)) return null;
	return db.one('SELECT id, player, data, expires FROM sessions WHERE id = $1 AND expires > now()', hash(token));
}
// Nouvelle session à chaque connexion : un identifiant connu avant ne sert plus à rien
export async function createSession(req, res, { player = null, data = {} }) {
	await closeSession(req, res);
	const life = player ? LIFETIME : LOGIN_LIFETIME;
	const token = crypto.randomBytes(32).toString('base64url');
	await db.exec('INSERT INTO sessions (id, player, data, expires) VALUES ($1, $2, $3, $4)', hash(token), player, JSON.stringify(data), fromNow(life));
	res.cookie(COOKIE, token, { ...OPTIONS, maxAge: life });
}
export async function closeSession(req, res) {
	const token = req.cookies[COOKIE];
	if (!valid(token)) return;
	await db.exec('DELETE FROM sessions WHERE id = $1', hash(token));
	res.clearCookie(COOKIE, OPTIONS);
}
export async function extendSession(req, res, s) {
	if (new Date(s.expires) - Date.now() > LIFETIME - DAY) return;
	await db.exec('UPDATE sessions SET expires = $1 WHERE id = $2', fromNow(LIFETIME), s.id);
	res.cookie(COOKIE, req.cookies[COOKIE], { ...OPTIONS, maxAge: LIFETIME });
}
export const pruneSessions = () => db.exec('DELETE FROM sessions WHERE expires < now()');
