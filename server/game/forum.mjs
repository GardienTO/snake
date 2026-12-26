// Forum : lisible par tous, écrit par les joueurs, modéré par les administrateurs
import { db, transaction } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { dateTimeFr } from '../core/time.mjs';
import { avatarUrl, isAdmin } from './players.mjs';
import { settings } from './settings.mjs';
import { draw, keepFruits } from './draws.mjs';
import { LINKED, etEdit, etNewThread, etReply, freshList, freshThread, sectionUrl, threadUrl } from './etforum.mjs';
import { CODE, hasRoll } from '../../src/js/common/dice.js';

const PER_LIST = 30, PER_THREAD = 20;
const TITLE_MAX = 60, TEXT_MAX = 4000;

const RULES = {
	id: -1, title: 'Règles générales du forum', sticky: true, closed: true,
	text: 'Bienvenue sur le forum de Snake !\n\nPartagez vos scores, vos mains préférées et vos stratégies, posez vos questions.\n'
		+ 'Restez courtois, pas de flood, et un sujet par question. Bon appétit :)',
};

export const clean = (v, max, rows) => (typeof v === 'string' ? v : '').replace(/\r\n?/g, '\n')
	.replace(rows ? /[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]/gu : /[\p{C}\p{Zl}\p{Zp}]/gu, c => rows && c === '\n' ? c : ' ').trim().slice(0, max).trim();
// Avec la liaison, un auteur peut n'avoir jamais joué ici
const NAME_SQL = t => `COALESCE(j.pseudo, ${t}.author, 'Modération')`;
const linked = x => LINKED && !!x?.etwin_id;
export const checkId = v => {
	if (!Number.isInteger(v) || v < 1 || v > 2 ** 31 - 1) throw new HttpError('Ce message n\'existe pas (ou plus).', 404);
	return v;
};

// Joueurs cités par @pseudo
export async function mentionsIn(q, texts) {
	const names = [...new Set(texts.flatMap(t => [...t.matchAll(/@([\p{L}\p{N}_-]{2,20})/gu)].map(x => x[1].toLowerCase())))];
	const l = names.length ? await q.all('SELECT id, pseudo FROM players WHERE LOWER(pseudo) = ANY($1::text[])', names) : [];
	return Object.fromEntries(l.map(j => [j.pseudo.toLowerCase(), j]));
}

// Tout ce qui existait avant la première visite compte comme lu
async function readBefore(me) {
	if (!me) return 0;
	return me.forum_read ?? await db.val('UPDATE players SET forum_read = (SELECT COALESCE(MAX(id), 0) FROM forum_posts) WHERE id = $1 RETURNING forum_read', me.id);
}

export async function forumPage(me, { t, p }) {
	const page = p >= 1 ? p : 0;
	const base = { member: !!me, admin: isAdmin(me), ...LINKED && { section: sectionUrl, noAccess: !!me && !me.access } };
	return { ...base, ...await (t === undefined ? list(me, page || 1) : thread(me, t, page)) };
}

async function list(me, page) {
	if (LINKED) await freshList();
	const readId = await readBefore(me), myId = me?.id ?? 0;
	const pages = Math.max(1, Math.ceil(await db.val('SELECT COUNT(*)::int FROM forum_threads') / PER_LIST));
	page = Math.min(page, pages);
	const l = await db.all(`SELECT s.id, s.title, s.sticky, s.closed, s.last_post_at, s.player, ${NAME_SQL('s')} AS pseudo, d.pseudo AS last_pseudo,
		(SELECT COUNT(*)::int - 1 FROM forum_posts m WHERE m.thread = s.id) AS replies,
		(SELECT COUNT(*)::int FROM forum_posts m WHERE m.thread = s.id AND m.player IS DISTINCT FROM $1 AND m.id > GREATEST($2, COALESCE(l.last_id, 0))) AS fresh
		FROM forum_threads s LEFT JOIN players j ON j.id = s.player
		JOIN LATERAL (SELECT ${NAME_SQL('m')} AS pseudo FROM forum_posts m LEFT JOIN players j ON j.id = m.player WHERE m.thread = s.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) d ON TRUE
		LEFT JOIN forum_reads l ON l.thread = s.id AND l.player = $1
		ORDER BY s.sticky DESC, s.last_post_at DESC, s.id DESC LIMIT ${PER_LIST} OFFSET $3`, myId, readId, (page - 1) * PER_LIST);
	if (!me) for (const s of l) s.fresh = 0;
	return { page, pages, threads: page > 1 ? l : [{ id: RULES.id, title: RULES.title, sticky: true, closed: true, replies: 0, fresh: 0, pseudo: 'Modération' }, ...l] };
}

async function thread(me, id, page) {
	if (id === RULES.id) return { page: 1, pages: 1, thread: RULES, messages: [{ id: 0, pseudo: 'Modération', moderation: true, text: RULES.text }], mentions: {} };
	const read = () => Number.isInteger(id) && db.one('SELECT id, title, sticky, closed, etwin_id FROM forum_threads WHERE id = $1', id);
	let s = await read();
	if (linked(s)) {
		await freshThread(s.etwin_id);
		s = await read();
	}
	if (!s) throw new HttpError('Ce sujet n\'existe pas (ou plus).', 404);
	const readId = me ? Math.max(await readBefore(me), await db.val('SELECT last_id FROM forum_reads WHERE player = $1 AND thread = $2', me.id, id) ?? 0) : null;
	const total = await db.val('SELECT COUNT(*)::int FROM forum_posts WHERE thread = $1', id);
	const pages = Math.max(1, Math.ceil(total / PER_THREAD));
	// Sans page demandée : celle du premier message pas encore lu
	if (!page && me) {
		const readCount = await db.val('SELECT COUNT(*)::int FROM forum_posts WHERE thread = $1 AND (id <= $2 OR player = $3)', id, readId, me.id);
		page = readCount < total && readCount > 0 ? Math.floor(readCount / PER_THREAD) + 1 : 1;
	}
	page = Math.min(page || 1, pages);
	const start = (page - 1) * PER_THREAD;
	const l = await db.all(`SELECT m.id, m.text, m.created_at, m.edited_at, m.etwin_id, m.player, ${NAME_SQL('m')} AS pseudo, m.player IS NULL AND m.author IS NULL AS moderation, j.avatar, j.admin AS author_admin,
		(SELECT COALESCE(MAX(score), 0) FROM games WHERE player = j.id AND state = 'done') AS record
		FROM forum_posts m LEFT JOIN players j ON j.id = m.player WHERE m.thread = $1 ORDER BY m.created_at, m.id LIMIT ${PER_THREAD} OFFSET $2`, id, start);
	if (me && l.length) await db.exec('INSERT INTO forum_reads (player, thread, last_id) VALUES ($1, $2, $3) ON CONFLICT (player, thread) DO UPDATE SET last_id = GREATEST(forum_reads.last_id, $3)', me.id, id, Math.max(...l.map(m => m.id)));
	return {
		page, pages, thread: { id, title: s.title, sticky: s.sticky, closed: s.closed, url: linked(s) ? threadUrl(s.etwin_id) : null },
		messages: l.map((m, i) => {
			const mine = me?.id === m.player;
			const { author_admin, ...rest } = m;
			const free = mine && !s.closed && !hasRoll(m.text);
			// Là-bas, seul le dernier message d'un sujet se modifie, et rien ne s'efface
			const rights = linked(m) ? { editable: free && start + i === total - 1, deletable: false } : { editable: free || isAdmin(me), deletable: free || isAdmin(me) };
			return { ...rest, avatar: avatarUrl(m.player, m.avatar), first: start + i === 0 && !linked(m), admin: author_admin, fresh: !!me && !mine && m.id > readId, ...rights };
		}),
		mentions: await mentionsIn(db, l.map(m => m.text)),
	};
}

function checkCanWrite(me) {
	if (me.muted_until && new Date(me.muted_until) > new Date()) throw new HttpError(`La modération vous a retiré la parole jusqu'au ${dateTimeFr(me.muted_until)}.`, 403);
}
export async function throttle(q, me, table = 'forum_posts') {
	checkCanWrite(me);
	await q.one('SELECT id FROM players WHERE id = $1 FOR UPDATE', me.id);
	if (await q.val(`SELECT 1 FROM ${table} WHERE player = $1 AND created_at > now() - $2 * interval '1 second' LIMIT 1`, me.id, settings.wait)) throw new HttpError('Patientez quelques secondes entre deux messages.', 429);
}
const pending = new Set();
// Un envoi à la fois par joueur, et par sujet à continuer
async function oneAtATime(keys, f) {
	if (keys.some(c => pending.has(c))) throw new HttpError('Patientez quelques secondes entre deux messages.', 429);
	for (const c of keys) pending.add(c);
	return f().finally(() => keys.forEach(c => pending.delete(c)));
}
export const prepare = async (q, me, text) => draw(await keepFruits(q, me.id, text));
const write = async (q, thread, me, text) => q.val('INSERT INTO forum_posts (thread, player, text) VALUES ($1, $2, $3) RETURNING id', thread, me.id, await prepare(q, me, text));

async function ownPost(q, me, id) {
	const m = await q.one(`SELECT m.*, s.closed, (SELECT MIN(id) FROM forum_posts WHERE thread = s.id) AS first
		FROM forum_posts m JOIN forum_threads s ON s.id = m.thread WHERE m.id = $1 FOR UPDATE OF m`, checkId(id));
	if (!m) throw new HttpError('Ce message n\'existe pas (ou plus).', 404);
	if (!isAdmin(me) && (m.player !== me.id || m.closed)) throw new HttpError('Vous ne pouvez pas toucher à ce message.', 403);
	// Sinon on pourrait recommencer jusqu'au résultat voulu
	if (!isAdmin(me) && hasRoll(m.text)) throw new HttpError('Un message avec un tirage ne peut être ni modifié ni effacé.');
	return m;
}
const MODERATED_THERE = 'Ce sujet se modère sur le forum d\'Eternaltwin.';
const toggle = column => async (me, { id, yes }) => {
	if (!isAdmin(me)) throw new HttpError('Réservé à la modération.', 403);
	const s = await db.one('SELECT etwin_id FROM forum_threads WHERE id = $1', checkId(id));
	if (linked(s) && (column !== 'sticky' || yes === true)) throw new HttpError(MODERATED_THERE);
	await db.exec(`UPDATE forum_threads SET ${column} = $2 WHERE id = $1`, id, yes === true);
	return { ok: true };
};

export const FORUM = {
	async thread(me, d) {
		const title = clean(d.title, TITLE_MAX), text = clean(d.text, TEXT_MAX, true);
		if (!title || !text) throw new HttpError('Il faut un titre et un message.');
		if (LINKED) return oneAtATime(['player ' + me.id], async () => {
			await transaction(q => throttle(q, me));
			return { id: await etNewThread(me, title, await prepare(db, me, text)) };
		});
		return transaction(async q => {
			await throttle(q, me);
			const id = await q.val('INSERT INTO forum_threads (title, player) VALUES ($1, $2) RETURNING id', title, me.id);
			await write(q, id, me, text);
			return { id };
		});
	},
	async reply(me, d) {
		const text = clean(d.text, TEXT_MAX, true);
		if (!text) throw new HttpError('Message vide.');
		const id = checkId(d.id);
		const open = async q => {
			await throttle(q, me);
			const s = await q.one('SELECT id, title, closed, etwin_id FROM forum_threads WHERE id = $1 FOR UPDATE', id);
			if (!s) throw new HttpError('Ce sujet n\'existe pas (ou plus).', 404);
			if (s.closed && (LINKED || !isAdmin(me))) throw new HttpError('Sujet fermé.', 403);
			return s;
		};
		if (LINKED) await oneAtATime(['player ' + me.id, 'thread ' + id], async () => {
			const s = await transaction(open), t = await prepare(db, me, text);
			await (s.etwin_id ? etReply(me, s, t) : etNewThread(me, s.title, t, id));
		});
		else await transaction(async q => {
			await open(q);
			await write(q, id, me, text);
			await q.exec('UPDATE forum_threads SET last_post_at = now() WHERE id = $1', id);
		});
		return { page: Math.ceil(await db.val('SELECT COUNT(*)::int FROM forum_posts WHERE thread = $1', id) / PER_THREAD) };
	},
	async edit(me, d) {
		checkCanWrite(me);
		const title = clean(d.title, TITLE_MAX), text = clean(d.text, TEXT_MAX, true);
		if (!text) throw new HttpError('Message vide.');
		const remote = LINKED && await db.one('SELECT * FROM forum_posts WHERE id = $1 AND etwin_id IS NOT NULL', checkId(d.id));
		if (remote) {
			if (remote.player !== me.id) throw new HttpError('Vous ne pouvez pas toucher à ce message.', 403);
			if ([remote.text, text].some(hasRoll) || text.search(CODE) >= 0) throw new HttpError('Un message avec un tirage ne peut pas être modifié, et les tirages se font dans un nouveau message.');
			await oneAtATime(['player ' + me.id], async () => etEdit(me, remote, await keepFruits(db, me.id, text)));
			return { ok: true };
		}
		return transaction(async q => {
			const m = await ownPost(q, me, d.id);
			if (!isAdmin(me) && (hasRoll(text) || text.search(CODE) >= 0)) throw new HttpError('Les tirages se font dans un nouveau message.');
			await q.exec('UPDATE forum_posts SET text = $2, edited_at = now() WHERE id = $1', m.id, draw(await keepFruits(q, m.player, text), m.text));
			if (title && m.first === m.id) await q.exec('UPDATE forum_threads SET title = $2 WHERE id = $1', m.thread, title);
			return { ok: true };
		});
	},
	async erase(me, d) {
		return transaction(async q => {
			const m = await ownPost(q, me, d.id);
			if (linked(m)) throw new HttpError(MODERATED_THERE);
			await q.exec('DELETE FROM forum_posts WHERE id = $1', m.id);
			const at = await q.val('SELECT MAX(created_at) FROM forum_posts WHERE thread = $1', m.thread);
			if (at) await q.exec('UPDATE forum_threads SET last_post_at = $2 WHERE id = $1', m.thread, at);
			else await q.exec('DELETE FROM forum_threads WHERE id = $1', m.thread);
			return { rest: !!at };
		});
	},
	pin: toggle('sticky'),
	close: toggle('closed'),
	async 'read-all'(me) {
		await db.exec('UPDATE players SET forum_read = (SELECT COALESCE(MAX(id), 0) FROM forum_posts) WHERE id = $1', me.id);
		return { ok: true };
	},
};
