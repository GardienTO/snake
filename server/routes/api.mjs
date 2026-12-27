import express from 'express';
import { BASE } from '../config.mjs';
import { db } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { closeSession } from '../core/session.mjs';
import { limit } from '../core/limits.mjs';
import { etwin } from '../controllers/etwin.mjs';
import { ADMIN, VIEWS } from '../game/admin.mjs';
import { buy, collectionPage } from '../game/shop.mjs';
import { sell } from '../game/bazar.mjs';
import { playerPage } from '../game/profile.mjs';
import { COMMENTS, commentsOf } from '../game/comments.mjs';
import { FORUM, forumPage } from '../game/forum.mjs';
import { avatarImage, claimBonus, isAdmin, setAvatar, tokensPage } from '../game/players.mjs';
import { arenaPage, finish, fruitsPage, replayPage, saveFavorites, start } from '../game/games.mjs';
import { receive } from '../game/live.mjs';
import { newRewards, questsPage } from '../game/quests.mjs';
import { settings } from '../game/settings.mjs';
import { ranking, scoresPage } from '../game/scores.mjs';
import { startTournament, tournamentPage } from '../game/tournament.mjs';
import { importTwinoid, removeTwinoid } from '../game/twinoid.mjs';

const PUBLIC_KEYS = ['card', 'pack', 'ticket', 'bonus', 'uncommon', 'rare', 'open', 'close', 'signup', 'places', 'prize1', 'prize2', 'prize3'];
const publicPrices = () => ({ ...Object.fromEntries(PUBLIC_KEYS.map(k => [k, settings[k]])), common: 100 - settings.uncommon - settings.rare });
const toInt = v => /^-?\d{1,9}$/.test(v) ? +v : NaN;

const PAGES = {
	arene: arenaPage, tournoi: tournamentPage, cartes: collectionPage, classement: scoresPage, fruits: fruitsPage,
	quetes: j => questsPage(db, j),
	jetons: (j, q) => tokensPage(j, toInt(q.p)),
};
const ACTIONS = {
	'arene/start': start, 'arene/live': receive, 'arene/end': finish, 'arene/favorites': saveFavorites,
	'tournoi/start': startTournament, 'tournoi/live': receive, 'tournoi/end': finish,
	buyCard: buy, sellCard: sell,
	selScore: (j, d, me) => ranking(me, d._s),
	'api/bonus': claimBonus, 'api/avatar': (j, d) => setAvatar(j, d ?? {}),
	'api/twinoid': importTwinoid, 'api/twinoid/remove': removeTwinoid,
};

// Ce qui peut débloquer une récompense
const EARNING = ['arene/end', 'tournoi/end', 'buyCard'];

export const CLOSED = 'Snake est fermé pour travaux. Revenez un peu plus tard !';

export function apiRoutes() {
	const r = express.Router();
	r.use((req, res, next) => {
		if (req.method === 'POST' || /^\/(api|auth)\//.test(req.path)) limit(req);
		if (req.method === 'POST') {
			// En-tête à nous : un formulaire d'un autre site ne peut pas l'envoyer
			if (req.get('X-Snake') !== '1') throw new HttpError('Requête refusée.', 403);
			res.set('Cache-Control', 'no-store');
		}
		next();
	});
	const small = express.json({ limit: '100kb', strict: false }), large = express.json({ limit: '4mb', strict: false });
	r.use((req, res, next) => (req.player && /^\/(arene|tournoi)\/end$/.test(req.path) ? large : small)(req, res, next));

	r.get('/auth/etwin', etwin);
	r.post('/api/logout', async (req, res) => {
		await closeSession(req, res);
		res.json({ ok: true });
	});

	// Site fermé : seuls les administrateurs entrent, mais une partie commencée peut se terminer
	r.use((req, res, next) => {
		const api = req.path.startsWith('/api/') || req.method === 'POST';
		if (settings.closed && api && !isAdmin(req.player) && !/^\/((arene|tournoi)\/(live|end)|api\/page\/index)$/.test(req.path)) throw new HttpError(settings.reason || CLOSED, 503);
		next();
	});

	const needPlayer = req => {
		if (!req.player) throw new HttpError('Connectez-vous pour jouer.', 401);
		return req.player.id;
	};

	r.get('/api/page/:name', async (req, res) => {
		res.set('Cache-Control', 'no-store');
		const { name } = req.params;
		const me = req.player;
		const out = { base: BASE, me: me && { id: me.id, pseudo: me.pseudo }, now: Date.now() };
		if (name === 'replay') {
			const id = toInt(req.query.id);
			out.data = await replayPage(id);
			out.comments = await commentsOf(me, id);
		}
		else if (name === 'joueur') out.data = await playerPage(me, toInt(req.query.id));
		else if (name === 'forum') out.data = await forumPage(me, { t: req.query.t === undefined ? undefined : toInt(req.query.t), p: toInt(req.query.p) });
		else if (Object.hasOwn(PAGES, name)) out.data = me ? await PAGES[name](me.id, req.query) : null;
		else if (name === 'aide') out.data = publicPrices();
		else if (name !== 'index') throw new HttpError('Page inconnue.', 404);
		const rewards = me ? await newRewards(me.id) : [];
		if (rewards.length) out.rewards = rewards;
		res.json(out);
	});
	const needAdmin = req => {
		if (!isAdmin(req.player)) throw new HttpError('Réservé à l\'administration.', 403);
		return req.player;
	};
	r.get('/api/admin/:view', async (req, res) => {
		needAdmin(req);
		if (!Object.hasOwn(VIEWS, req.params.view)) throw new HttpError('Page inconnue.', 404);
		const { q, filter, sort, id, p } = req.query;
		res.set('Cache-Control', 'no-store').json(await VIEWS[req.params.view]({ q, filter, sort, id: toInt(id), p: toInt(p) }));
	});
	for (const [name, f] of Object.entries(ADMIN)) r.post('/api/admin/' + name, async (req, res) => res.json(await f(needAdmin(req), req.body ?? {})));
	r.get('/avatar/:id', async (req, res) => {
		const im = await avatarImage(toInt(req.params.id) || 0);
		if (!im) throw new HttpError('Pas d\'avatar.', 404);
		res.type('image/jpeg').set('Cache-Control', 'public, max-age=31536000, immutable').send(Buffer.from(im));
	});
	for (const [name, f] of Object.entries(FORUM)) r.post('/api/forum/' + name, async (req, res) => {
		needPlayer(req);
		res.json(await f(req.player, req.body ?? {}));
	});
	for (const [name, f] of Object.entries(COMMENTS)) r.post('/api/comment/' + name, async (req, res) => {
		if (name !== 'list') needPlayer(req);
		res.json(await f(req.player, req.body ?? {}));
	});
	r.post('/api/friend', async (req, res) => {
		const me = needPlayer(req), id = req.body?.id;
		if (!Number.isInteger(id) || id === me || !await db.val('SELECT 1 FROM players WHERE id = $1', id)) throw new HttpError('Joueur inconnu.');
		if (req.body.add) await db.exec('INSERT INTO friends (player, friend) VALUES ($1, $2) ON CONFLICT DO NOTHING', me, id);
		else await db.exec('DELETE FROM friends WHERE player = $1 AND friend = $2', me, id);
		res.json({ ok: true });
	});
	for (const [name, f] of Object.entries(ACTIONS)) r.post('/' + name, async (req, res) => {
		const id = needPlayer(req), out = await f(id, req.body ?? {}, req.player);
		const rewards = EARNING.includes(name) ? await newRewards(id) : [];
		res.json(rewards.length ? { ...out, _rewards: rewards } : out);
	});
	return r;
}
