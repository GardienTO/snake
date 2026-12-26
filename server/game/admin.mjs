// Administration : tableau de bord, joueurs, parties, modération, cadeaux, réglages et journal.
// Tout ce qui change quelque chose est noté dans le journal, dans la même transaction.
import { Texts } from '../../src/js/common/texts.js';
import { ETERNALTWIN, TIMEZONE, adminFromEnv } from '../config.mjs';
import { db, transaction } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { addDays, day } from '../core/time.mjs';
import { addCards, validCard } from './cards.mjs';
import { COMMENTS } from './comments.mjs';
import { FORUM } from './forum.mjs';
import { LINKED } from './etforum.mjs';
import { addTokens, avatarUrl, isAdmin, setAvatar } from './players.mjs';
import { NAMES, loadSettings, saveSettings, settings } from './settings.mjs';
import { disconnect } from './tournament.mjs';

const PER_PAGE = 30, DAYS = 30;
const ONLINE = 'seen_at > now() - interval \'5 minutes\'';
const cardName = t => Texts[t].name;

const note = (q, me, action, target = null) => q.exec('INSERT INTO admin_log (admin, action, target, target_name) VALUES ($1, $2, $3, $4)', me.pseudo, action, target?.id ?? null, target?.pseudo ?? null);
const intIn = (v, min, max, what) => {
	if (!Number.isInteger(v) || v < min || v > max) throw new HttpError(`${what} : un nombre de ${min} à ${max}.`);
	return v;
};
const pageOf = p => (p >= 1 && p <= 1e6 ? p : 1);

async function chart(sql) {
	const m = new Map((await db.all(sql, TIMEZONE)).map(r => [r.day, r.n]));
	const end = day();
	return Array.from({ length: DAYS }, (_, i) => addDays(end, i - DAYS + 1)).map(j => [j, m.get(j) ?? 0]);
}
const perDay = (table, col, what = '*', extra = '') => chart(`SELECT to_char(${col} AT TIME ZONE $1, 'YYYY-MM-DD') AS day, COUNT(${what})::int AS n
	FROM ${table} WHERE ${col} > now() - interval '${DAYS + 1} days' ${extra} GROUP BY 1`);

async function dashboard() {
	const j = await db.one(`SELECT COUNT(*)::int AS players, COUNT(*) FILTER (WHERE ${ONLINE})::int AS online,
		COUNT(*) FILTER (WHERE seen_at > now() - interval '1 day')::int AS seen1, COUNT(*) FILTER (WHERE seen_at > now() - interval '7 days')::int AS seen7,
		COUNT(*) FILTER (WHERE banned)::int AS banned, COALESCE(SUM(tokens), 0)::bigint AS tokens FROM players`);
	const p = await db.one(`SELECT COUNT(*) FILTER (WHERE state = 'done')::int AS done, COUNT(*) FILTER (WHERE state = 'refused')::int AS refused,
		COUNT(*) FILTER (WHERE state = 'done' AND ended_at > now() - interval '1 day')::int AS done1, COALESCE(MAX(score) FILTER (WHERE state = 'done'), 0) AS record FROM games`);
	const misc = await db.one(`SELECT (SELECT COUNT(*)::int FROM forum_posts) AS messages, (SELECT COUNT(*)::int FROM forum_threads) AS threads,
		(SELECT COALESCE(SUM(n), 0)::int FROM cards) AS cards, (SELECT COUNT(*)::int FROM tournaments WHERE state = 'done') AS tournaments,
		(SELECT COUNT(*)::int FROM tournaments WHERE state IN ('signup', 'draft', 'play')) AS open_tournaments, pg_database_size(current_database())::bigint AS base`);
	return {
		...j, ...p, ...misc,
		charts: {
			games: await perDay('games', 'ended_at', '*', 'AND state = \'done\''), active: await perDay('games', 'started_at', 'DISTINCT player'),
			signups: await perDay('players', 'created_at'), messages: await perDay('forum_posts', 'created_at'),
		},
		server: { node: process.version, uptime: Math.round(process.uptime()), memory: process.memoryUsage().rss },
	};
}

const FILTERS = {
	online: ONLINE, active: 'seen_at > now() - interval \'7 days\'', idle: '(seen_at IS NULL OR seen_at < now() - interval \'30 days\')',
	muted: 'muted_until > now()', banned: 'banned', admins: 'admin',
};
const SORTS = { seen_at: 'seen_at DESC NULLS LAST', created_at: 'id DESC', tokens: 'tokens DESC', record: 'record DESC', pseudo: 'LOWER(pseudo)' };
const playerRow = j => ({
	id: j.id, pseudo: j.pseudo, tokens: j.tokens, created_at: j.created_at, seen_at: j.seen_at, online: !!j.seen_at && Date.now() - new Date(j.seen_at) < 300000,
	banned: j.banned, admin: isAdmin(j), muted_until: j.muted_until && new Date(j.muted_until) > new Date() ? j.muted_until : null, games: j.games, record: j.record,
});
async function players({ q, filter, sort, p }) {
	const where = ['strpos(LOWER(pseudo), LOWER($1)) > 0'];
	if (Object.hasOwn(FILTERS, filter ?? '')) where.push(FILTERS[filter]);
	const search = String(q ?? '').trim().slice(0, 20), page = pageOf(p);
	const order = Object.hasOwn(SORTS, sort ?? '') ? SORTS[sort] : SORTS.seen_at;
	const total = await db.val(`SELECT COUNT(*)::int FROM players WHERE ${where.join(' AND ')}`, search);
	const l = await db.all(`SELECT * FROM (SELECT j.*, (SELECT COUNT(*)::int FROM games WHERE player = j.id AND state = 'done') AS games,
		(SELECT COALESCE(MAX(score), 0) FROM games WHERE player = j.id AND state = 'done') AS record FROM players j) x
		WHERE ${where.join(' AND ')} ORDER BY ${order}, id LIMIT ${PER_PAGE} OFFSET $2`, search, (page - 1) * PER_PAGE);
	return { total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)), players: l.map(playerRow) };
}

async function player({ id }) {
	const j = Number.isInteger(id) && await db.one(`SELECT j.*, (SELECT COUNT(*)::int FROM games WHERE player = j.id AND state = 'done') AS games,
		(SELECT COALESCE(MAX(score), 0) FROM games WHERE player = j.id AND state = 'done') AS record FROM players j WHERE id = $1`, id);
	if (!j) throw new HttpError('Ce joueur n\'existe pas.', 404);
	return {
		...playerRow(j), avatar: avatarUrl(j.id, j.avatar), custom: j.avatar > 0, etwin: `${ETERNALTWIN.uri}users/${j.etwin_id}`, lotteries: j.lotteries, tournaments: j.tournaments,
		refused: await db.val('SELECT COUNT(*)::int FROM games WHERE player = $1 AND state = \'refused\'', id),
		messages: await db.val('SELECT COUNT(*)::int FROM forum_posts WHERE player = $1', id),
		cards: await db.all('SELECT type, n FROM cards WHERE player = $1 AND n > 0 ORDER BY type', id),
		history: await db.all('SELECT n, label, created_at FROM wallet_history WHERE player = $1 ORDER BY id DESC LIMIT 15', id),
		log: await db.all('SELECT admin, action, created_at FROM admin_log WHERE target = $1 ORDER BY id DESC LIMIT 10', id),
	};
}

async function games({ filter, p }) {
	const where = { refused: 'p.state = \'refused\'', records: 'p.state = \'done\'', check: 'p.state = \'done\' AND p.note IS NOT NULL' }[filter] ?? 'p.state IN (\'done\', \'refused\')';
	const page = pageOf(p), order = filter === 'records' ? 'p.score DESC' : 'p.ended_at DESC NULLS LAST';
	const total = await db.val(`SELECT COUNT(*)::int FROM games p WHERE ${where}`);
	return {
		total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)),
		games: await db.all(`SELECT p.id, p.player, j.pseudo, p.state, p.score, p.fruits, p.duration, p.ended_at, p.hand, p.tournament, p.note FROM games p JOIN players j ON j.id = p.player
			WHERE ${where} ORDER BY ${order}, p.id DESC LIMIT ${PER_PAGE} OFFSET $1`, (page - 1) * PER_PAGE),
	};
}

async function moderation({ p }) {
	const page = pageOf(p), total = await db.val('SELECT COUNT(*)::int FROM forum_posts');
	return {
		total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)),
		messages: await db.all(`SELECT m.id, m.thread, m.text, m.created_at, m.player, COALESCE(j.pseudo, m.author, 'Modération') AS pseudo, s.title, ${LINKED} AND m.etwin_id IS NOT NULL AS linked FROM forum_posts m LEFT JOIN players j ON j.id = m.player
			JOIN forum_threads s ON s.id = m.thread ORDER BY m.id DESC LIMIT ${PER_PAGE} OFFSET $1`, (page - 1) * PER_PAGE),
		punished: await db.all('SELECT id, pseudo, banned, CASE WHEN muted_until > now() THEN muted_until END AS muted_until FROM players WHERE banned OR muted_until > now() ORDER BY LOWER(pseudo) LIMIT 100'),
	};
}

async function comments({ p }) {
	const page = pageOf(p), total = await db.val('SELECT COUNT(*)::int FROM comments');
	return {
		total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)),
		comments: await db.all(`SELECT c.id, c.game, c.text, c.created_at, c.player, j.pseudo, a.pseudo AS author, g.score FROM comments c JOIN players j ON j.id = c.player
			JOIN games g ON g.id = c.game JOIN players a ON a.id = g.player ORDER BY c.id DESC LIMIT ${PER_PAGE} OFFSET $1`, (page - 1) * PER_PAGE),
	};
}

async function log({ p }) {
	const page = pageOf(p), total = await db.val('SELECT COUNT(*)::int FROM admin_log');
	return {
		total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)),
		rows: await db.all(`SELECT admin, action, target, target_name, created_at FROM admin_log ORDER BY id DESC LIMIT ${PER_PAGE} OFFSET $1`, (page - 1) * PER_PAGE),
	};
}

export const VIEWS = { dashboard, players, player, games, moderation, comments, log, settings: async () => settings };

// Actions sur un joueur : (q, player, request, me) -> phrase du journal

const notSelf = (j, me) => {
	if (j.id === me.id) throw new HttpError('Impossible sur votre propre compte.');
	if (isAdmin(j)) throw new HttpError('Ce joueur est administrateur : retirez-lui d\'abord ce rôle.');
};
const ON_PLAYER = {
	async tokens(q, j, { n }) {
		intIn(n, -1000000, 1000000, 'Jetons');
		const actual = Math.max(n, -j.tokens);
		if (!actual) throw new HttpError(n ? 'Ce joueur n\'a plus de jetons.' : 'Combien de jetons ?');
		await addTokens(q, j.id, actual, actual > 0 ? 'Cadeau de l\'administration' : 'Retrait par l\'administration');
		return actual > 0 ? `a donné ${actual} jetons` : `a retiré ${-actual} jetons`;
	},
	async card(q, j, { type, n }) {
		if (!validCard(type)) throw new HttpError('Carte inconnue.');
		intIn(n, -100, 100, 'Exemplaires');
		const a = await q.val('SELECT n FROM cards WHERE player = $1 AND type = $2', j.id, type) ?? 0;
		const actual = Math.max(n, -a);
		if (!actual) throw new HttpError(n ? 'Ce joueur n\'a pas cette carte.' : 'Combien d\'exemplaires ?');
		if (actual > 0) await addCards(q, j.id, Array(actual).fill(type));
		else await q.exec('UPDATE cards SET n = n + $3 WHERE player = $1 AND type = $2', j.id, type, actual);
		return `a ${actual > 0 ? 'donné' : 'retiré'} ${Math.abs(actual)} × ${cardName(type)}`;
	},
	async pseudo(q, j, { pseudo }) {
		const p = String(pseudo ?? '').normalize('NFC').trim();
		if (!/^[\p{L}\p{N}_ -]{2,20}$/u.test(p)) throw new HttpError('Pseudo : de 2 à 20 lettres ou chiffres.');
		if (await q.val('SELECT 1 FROM players WHERE LOWER(pseudo) = LOWER($1) AND id <> $2', p, j.id)) throw new HttpError('Ce pseudo est déjà pris.');
		await q.exec('UPDATE players SET pseudo = $2 WHERE id = $1', j.id, p);
		return `a changé le pseudo en « ${p} »`;
	},
	async mute(q, j, { hours }, me) {
		intIn(hours, 0, 8760, 'Heures');
		if (hours) notSelf(j, me);
		await q.exec('UPDATE players SET muted_until = CASE WHEN $2::int > 0 THEN now() + $2::int * interval \'1 hour\' END WHERE id = $1', j.id, hours);
		return hours ? `a retiré la parole pour ${hours} h` : 'a rendu la parole';
	},
	async ban(q, j, { yes }, me) {
		notSelf(j, me);
		await q.exec('UPDATE players SET banned = $2 WHERE id = $1', j.id, yes === true);
		if (yes === true) {
			await q.exec('DELETE FROM sessions WHERE player = $1', j.id);
			disconnect(j.id);
		}
		return yes === true ? 'a banni ce joueur' : 'a levé le bannissement';
	},
	async admin(q, j, { yes }, me) {
		if (j.id === me.id) throw new HttpError('Vous ne pouvez pas changer votre propre rôle.');
		if (yes !== true && adminFromEnv(j.etwin_id, j.pseudo)) throw new HttpError('Ce joueur est nommé dans SNAKE_ADMINS, sur le serveur.');
		if (j.banned) throw new HttpError('Ce joueur est banni.');
		await q.exec('UPDATE players SET admin = $2 WHERE id = $1', j.id, yes === true);
		return yes === true ? 'a nommé administrateur' : 'a retiré le rôle d\'administrateur';
	},
	async delete(q, j, d, me) {
		notSelf(j, me);
		if (d.pseudo !== j.pseudo) throw new HttpError('Le pseudo recopié ne correspond pas.');
		if (await q.val('SELECT 1 FROM tournament_players tp JOIN tournaments t ON t.id = tp.tournament WHERE tp.player = $1 AND t.state IN (\'signup\', \'draft\', \'play\')', j.id))
			throw new HttpError('Ce joueur est dans un tournoi en cours : attendez la fin.');
		await q.exec('DELETE FROM players WHERE id = $1', j.id);
		await q.exec('DELETE FROM forum_threads s WHERE NOT EXISTS (SELECT 1 FROM forum_posts WHERE thread = s.id)');
		await q.exec('UPDATE forum_threads s SET last_post_at = (SELECT MAX(created_at) FROM forum_posts WHERE thread = s.id)');
		return 'a supprimé le compte';
	},
};

export const ADMIN = {
	async player(me, d) {
		if (d.action === 'avatar') {
			const j = await db.one('SELECT id, pseudo FROM players WHERE id = $1', intIn(d.id, 1, 2 ** 31 - 1, 'Joueur'));
			if (!j) throw new HttpError('Ce joueur n\'existe pas.', 404);
			await setAvatar(j.id, { image: null });
			await note(db, me, 'a retiré l\'avatar', j);
			return { ok: true };
		}
		if (!Object.hasOwn(ON_PLAYER, d.action ?? '')) throw new HttpError('Action inconnue.');
		return transaction(async q => {
			const j = await q.one('SELECT * FROM players WHERE id = $1 FOR UPDATE', intIn(d.id, 1, 2 ** 31 - 1, 'Joueur'));
			if (!j) throw new HttpError('Ce joueur n\'existe pas.', 404);
			const sentence = await ON_PLAYER[d.action](q, j, d, me);
			await note(q, me, sentence, d.action === 'delete' ? { pseudo: j.pseudo } : j);
			return { ok: true };
		});
	},
	// Sans « yes » : compte seulement les joueurs concernés
	async gift(me, { tokens = 0, type = null, n = 0, days = 0, yes }) {
		intIn(tokens, 0, 100000, 'Jetons');
		intIn(n, 0, 100, 'Exemplaires');
		intIn(days, 0, 3650, 'Jours');
		if (n && !validCard(type)) throw new HttpError('Carte inconnue.');
		if (!tokens && !n) throw new HttpError('Choisissez des jetons ou une carte à offrir.');
		return transaction(async q => {
			const ids = (await q.all('SELECT id FROM players WHERE NOT banned AND ($1::int = 0 OR seen_at > now() - $1::int * interval \'1 day\') ORDER BY id', days)).map(j => j.id);
			if (yes !== true || !ids.length) return { concerned: ids.length };
			if (tokens) {
				await q.exec('UPDATE players SET tokens = tokens + $2 WHERE id = ANY($1::int[])', ids, tokens);
				await q.exec('INSERT INTO wallet_history (player, n, label) SELECT x, $2, \'Cadeau de l\'\'administration\' FROM unnest($1::int[]) x', ids, tokens);
			}
			if (n) await q.exec('INSERT INTO cards (player, type, n) SELECT x, $2, $3 FROM unnest($1::int[]) x ON CONFLICT (player, type) DO UPDATE SET n = cards.n + $3', ids, type, n);
			await note(q, me, `a offert ${[tokens && `${tokens} jetons`, n && `${n} × ${cardName(type)}`].filter(Boolean).join(' et ')} à ${ids.length} joueur(s)`);
			return { concerned: ids.length, done: true };
		});
	},
	async score(me, { id }) {
		return transaction(async q => {
			const p = await q.one('SELECT p.id, p.score, p.state, p.tournament, j.id AS player, j.pseudo FROM games p JOIN players j ON j.id = p.player WHERE p.id = $1 FOR UPDATE OF p', intIn(id, 1, 2 ** 31 - 1, 'Partie'));
			if (p?.state !== 'done') throw new HttpError('Cette partie n\'est pas dans les classements.');
			if (p.tournament) throw new HttpError('Une partie de tournoi ne s\'annule pas.');
			await q.exec('UPDATE games SET state = \'refused\' WHERE id = $1', p.id);
			await note(q, me, `a annulé un score de ${p.score}`, { id: p.player, pseudo: p.pseudo });
			return { ok: true };
		});
	},
	async approve(me, { id }) {
		return transaction(async q => {
			const p = await q.one('SELECT p.score, p.note, j.id, j.pseudo FROM games p JOIN players j ON j.id = p.player WHERE p.id = $1 AND p.state = \'done\' FOR UPDATE OF p', intIn(id, 1, 2 ** 31 - 1, 'Partie'));
			if (!p?.note) throw new HttpError('Cette partie n\'est pas à vérifier.');
			await q.exec('UPDATE games SET note = NULL WHERE id = $1', id);
			await note(q, me, `a validé un score de ${p.score} (${p.note})`, p);
			return { ok: true };
		});
	},
	async message(me, { id }) {
		const m = Number.isInteger(id) && await db.one('SELECT m.text, j.id, j.pseudo FROM forum_posts m JOIN players j ON j.id = m.player WHERE m.id = $1', id);
		if (!m) throw new HttpError('Ce message n\'existe plus.', 404);
		await FORUM.erase(me, { id });
		await note(db, me, `a effacé un message du forum : « ${m.text.replace(/\s+/g, ' ').slice(0, 120)} »`, m);
		return { ok: true };
	},
	async comment(me, { id }) {
		const c = Number.isInteger(id) && await db.one('SELECT c.text, j.id, j.pseudo FROM comments c JOIN players j ON j.id = c.player WHERE c.id = $1', id);
		if (!c) throw new HttpError('Ce commentaire n\'existe plus.', 404);
		await COMMENTS.erase(me, { id });
		await note(db, me, `a effacé un commentaire de replay : « ${c.text.replace(/\s+/g, ' ').slice(0, 120)} »`, c);
		return { ok: true };
	},
	async settings(me, d) {
		const changed = await transaction(async q => {
			const n = await saveSettings(q, d);
			for (const [k, v] of Object.entries(n)) await note(q, me, `a réglé « ${NAMES[k]} » : ${v === true ? 'oui' : v === false ? 'non' : v === '' ? 'vide' : v}`);
			return n;
		});
		if (Object.keys(changed).length) await loadSettings();
		return settings;
	},
};
