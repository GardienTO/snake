// Connexion avec Eternaltwin (OAuth 2), la seule entrée du site
import crypto from 'node:crypto';
import { BASE, ETERNALTWIN, adminFromEnv } from '../config.mjs';
import { db } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { request } from '../core/eternaltwin.mjs';
import { COOKIE, createSession, readSession } from '../core/session.mjs';
import { createPlayer } from '../game/players.mjs';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const { uri, client, secret, callback, forum, friends } = ETERNALTWIN;
const SCOPE = ['base', forum && 'forum:write', friends && 'friends:read'].filter(Boolean).join(' ');

async function account(code) {
	try {
		const { access_token } = await request('oauth/token', {
			authorization: 'Basic ' + Buffer.from(`${client}:${secret}`).toString('base64'),
			body: { code: String(code), grant_type: 'authorization_code' },
		});
		const self = await request('api/v1/auth/self', { token: access_token });
		if (self.type !== 'AccessToken' || !UUID.test(self.user?.id)) throw new Error('réponse inattendue');
		// Le jeton n'est gardé que pour ce que le joueur a accepté
		const keep = (on, scope) => on && self.scopes?.[scope] ? access_token : undefined;
		return { id: self.user.id, name: self.user.display_name?.current?.value ?? '', data: { access: keep(forum, 'forum_write'), friends: keep(friends, 'friends_read') } };
	} catch (e) {
		console.error('Snake : Eternaltwin :', e.message);
		throw new HttpError('Eternaltwin a refusé la connexion ou ne répond pas : réessayez dans un moment.', 502);
	}
}

const findPlayer = id => db.one('SELECT id, banned, admin FROM players WHERE etwin_id = $1', id);
async function accountPlayer({ id, name }) {
	for (let tries = 3; ; tries--) {
		const j = await findPlayer(id);
		if (j) return j;
		// Déjà pris : le même compte, ou le même nom, vient d'arriver par une autre demande
		await createPlayer(name, id).catch(e => { if (e.code !== '23505' || !tries) throw e; });
	}
}

async function login(req, res) {
	const state = crypto.randomBytes(16).toString('hex');
	// Demandée depuis le forum ou un replay, la connexion y ramène
	const isId = v => /^[1-9]\d{0,8}$/.test(v), { forum: thread, replay } = req.query;
	const to = isId(replay) ? 'replay?id=' + replay : thread === undefined ? 'arene' : isId(thread) ? 'forum?t=' + thread : 'forum';
	await createSession(req, res, { data: { state, to } });
	res.redirect(`${uri}oauth/authorize?` + new URLSearchParams({ response_type: 'code', client_id: client, redirect_uri: callback, scope: SCOPE, state }));
}

async function comeBack(req, res) {
	const { code, state, error } = req.query;
	const { state: expected, to = 'arene' } = (await readSession(req.cookies[COOKIE]))?.data ?? {};
	if (!expected || expected !== state) throw new HttpError('La demande de connexion a expiré : recommencez.');
	if (error !== undefined) throw new HttpError('Connexion avec Eternaltwin annulée.');
	const c = await account(code);
	const j = await accountPlayer(c);
	if (j.banned) throw new HttpError('Ce compte a été banni.', 403);
	if (!j.admin && adminFromEnv(c.id, c.name)) await db.exec('UPDATE players SET admin = TRUE WHERE id = $1', j.id);
	await createSession(req, res, { player: j.id, data: c.data });
	res.redirect(BASE + to);
}

export const etwin = (req, res) => (req.query.code === undefined && req.query.error === undefined ? login : comeBack)(req, res);
