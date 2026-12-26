// Forum relié à une section du forum d'Eternaltwin (SNAKE_ETWIN_FORUM). La section est recopiée ici quand quelqu'un ouvre le
// forum, et les joueurs y écrivent en leur nom. Un message écrit ici garde son propre texte, tirages compris ; un message écrit
// là-bas est repris de sa mise en page.
import { setTimeout as wait } from 'node:timers/promises';
import { ETERNALTWIN } from '../config.mjs';
import { db, transaction } from '../core/db.mjs';
import { request } from '../core/eternaltwin.mjs';
import { HttpError } from '../core/errors.mjs';
import { fromHtml, toMarktwin } from './marktwin.mjs';
import { copy } from './draws.mjs';

const { forum: SECTION, uri } = ETERNALTWIN;
const API = 'api/v1/forum/';
const LIST_DELAY = 20000, THREAD_DELAY = 10000, PATIENCE = 1000;

export const LINKED = !!SECTION;
export const sectionUrl = LINKED ? `${uri}forum/sections/${SECTION}` : null;
export const threadUrl = id => `${uri}forum/threads/${id}`;

// --- Lecture

// Une page attend Eternaltwin une seconde au plus : ensuite, elle montre ce qui est déjà recopié
const reads = new Map();
function refresh(key, delay, read) {
	const l = reads.get(key) ?? { at: 0, work: null };
	reads.set(key, l);
	if (!l.work && Date.now() - l.at >= delay) l.work = read().catch(report).finally(() => Object.assign(l, { at: Date.now(), work: null }));
	return l.work && Promise.race([l.work, wait(PATIENCE, null, { ref: false })]);
}
const report = e => console.error('Snake : forum d\'Eternaltwin :', e.message);
export const freshList = () => refresh('', LIST_DELAY, readSection);
export const freshThread = id => refresh(id, THREAD_DELAY, () => readThread(id));

async function pages(path, game) {
	const l = [];
	let r;
	do {
		r = await request(`${API}${path}?offset=${l.length}&limit=100`);
		l.push(...r[game].items);
	} while (r[game].items.length && l.length < r[game].count);
	return [r, l];
}

async function readSection() {
	const seen = new Map((await db.all('SELECT etwin_id, etwin_seen FROM forum_threads WHERE etwin_id IS NOT NULL')).map(s => [s.etwin_id, s.etwin_seen]));
	for (const s of (await pages('sections/' + SECTION, 'threads'))[1]) {
		const state = JSON.stringify([s.title, s.is_pinned, s.is_locked, s.posts.count, s.last_post?.id]);
		if (seen.get(s.id) !== state) await readThread(s.id, state).catch(report);
		seen.delete(s.id);
	}
	// Absents de la liste : effacés, déplacés, ou simplement passés d'une page à l'autre pendant la lecture
	for (const id of seen.keys()) await readThread(id).catch(report);
}

// Vrai si le sujet a commencé ici, avant la liaison : il garde son auteur et son épingle
const STARTED_HERE = 'EXISTS (SELECT 1 FROM forum_posts WHERE thread = s.id AND etwin_id IS NULL)';

async function readThread(id, state = null) {
	const before = (await db.all('SELECT m.etwin_id FROM forum_posts m JOIN forum_threads s ON s.id = m.thread WHERE s.etwin_id = $1 AND m.etwin_id IS NOT NULL', id)).map(m => m.etwin_id);
	const [t, all] = await pages('threads/' + id, 'posts').catch(e => {
		if (e.response === 404) return [];
		throw e;
	});
	// Sans contenu : retiré par la modération
	const messages = all?.filter(p => typeof version(p).content?.html === 'string') ?? [];
	if (!messages.length || ![t.section.id, t.section.key].includes(SECTION)) return forget(id);
	const authors = messages.map(p => p.author.user?.id).filter(Boolean);
	await transaction(async q => {
		const players = new Map((await q.all('SELECT id, etwin_id FROM players WHERE etwin_id = ANY($1::uuid[])', authors)).map(j => [j.etwin_id, j.id]));
		const { player, author } = signature(messages[0], players);
		const thread = await q.val(`INSERT INTO forum_threads AS s (etwin_id, title, player, author, sticky, closed, last_post_at, etwin_seen) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
			ON CONFLICT (etwin_id) DO UPDATE SET title = $2, player = CASE WHEN ${STARTED_HERE} THEN s.player ELSE $3 END, author = $4,
				sticky = $5 OR s.sticky AND ${STARTED_HERE}, closed = $6, last_post_at = $7, etwin_seen = COALESCE($8, s.etwin_seen)
			RETURNING id`, id, t.title, player, author, t.is_pinned, t.is_locked, messages.at(-1).ctime, state);
		const copies = new Map((await q.all('SELECT etwin_id, etwin_version, player, COALESCE(edited_at, created_at) AS date FROM forum_posts WHERE thread = $1 AND etwin_id IS NOT NULL', thread)).map(m => [m.etwin_id, m]));
		for (const p of messages) {
			const m = copies.get(p.id), v = version(p), s = signature(p, players);
			// Un message modifié ici pendant cette lecture est plus récent
			if (!m || m.etwin_version !== v.id && new Date(m.date) <= new Date(v.time)) await keep(q, thread, p, s, await copy(q, s.player, fromHtml(v.content.html)));
			else if (m.player !== s.player) await q.exec('UPDATE forum_posts SET player = $2 WHERE etwin_id = $1', p.id, s.player);
		}
		const remaining = new Set(messages.map(p => p.id));
		await q.exec('DELETE FROM forum_posts WHERE etwin_id = ANY($1::uuid[])', before.filter(m => !remaining.has(m)));
	});
}

const version = p => p.revisions.last ?? p.revisions.items.at(-1);
// Sans auteur : la modération, qui écrit au nom de son rôle
const signature = (p, players) => p.author.type === 'UserForumActor' ? { player: players.get(p.author.user.id) ?? null, author: p.author.user.display_name.current.value } : { player: null, author: null };
const keep = (q, thread, p, { player, author }, text) => q.exec(`INSERT INTO forum_posts (thread, etwin_id, etwin_version, player, author, text, created_at, edited_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	ON CONFLICT (etwin_id) DO UPDATE SET thread = $1, etwin_version = $3, player = $4, author = $5, text = $6, edited_at = $8`,
thread, p.id, version(p).id, player, author, text, p.ctime, p.revisions.count > 1 ? version(p).time : null);

// Sujet qui n'est plus dans la section : ce qui avait été écrit ici avant la liaison reste
const forget = id => transaction(async q => {
	await q.exec('DELETE FROM forum_posts WHERE etwin_id IS NOT NULL AND thread = (SELECT id FROM forum_threads WHERE etwin_id = $1)', id);
	await q.exec(`DELETE FROM forum_threads s WHERE etwin_id = $1 AND NOT ${STARTED_HERE}`, id);
	await q.exec('UPDATE forum_threads s SET etwin_id = NULL, etwin_seen = NULL, last_post_at = (SELECT MAX(created_at) FROM forum_posts WHERE thread = s.id) WHERE etwin_id = $1', id);
});

// --- Écriture, au nom du joueur : jamais dans une transaction, Eternaltwin peut être lent

const LOG_IN_AGAIN = 'Pour écrire sur le forum, reconnectez-vous avec Eternaltwin en acceptant l\'écriture sur le forum.';
const REFUSALS = {
	400: ['Eternaltwin n\'accepte pas ce message : titre trop court, ou message trop long.', 400],
	403: ['Eternaltwin refuse ce message : sujet fermé, réponse déjà arrivée, ou compte privé de parole sur son forum.', 403],
	404: ['Ce sujet n\'existe plus sur le forum d\'Eternaltwin.', 404],
	409: ['Ce message a changé entre-temps : rechargez la page.', 409],
};
export const etCanWrite = async token => (await request('api/v1/auth/self', { token })).scopes?.forum_write === true;

async function send(me, path, body, method) {
	if (!me.access) throw new HttpError(LOG_IN_AGAIN, 403);
	try {
		return await request(API + path, { token: me.access, body, method });
	} catch (e) {
		if (e.response === 401 || e.response === 403 && !await etCanWrite(me.access).catch(() => true)) {
			await db.exec('UPDATE sessions SET data = data - \'access\' WHERE data->>\'access\' = $1', me.access);
			throw new HttpError(LOG_IN_AGAIN + ' Copiez d\'abord votre message.', 403);
		}
		if (!REFUSALS[e.response]) report(e);
		throw new HttpError(...REFUSALS[e.response] ?? ['Le forum d\'Eternaltwin ne répond pas : réessayez dans un instant.', 503]);
	}
}
const asMine = (me, p) => ({ player: me.id, author: p.author.user?.display_name.current.value ?? me.pseudo });

// old : sujet commencé ici avant la liaison. Il continue là-bas, avec cette réponse pour premier message.
export async function etNewThread(me, title, text, old = null) {
	const t = await send(me, 'sections/' + SECTION, { title: title.padEnd(2, '…'), body: toMarktwin(text) });
	const p = t.posts.items[0];
	return transaction(async q => {
		// Une lecture de la section a pu le recopier entre-temps
		if (old) await q.exec('DELETE FROM forum_threads WHERE etwin_id = $1', t.id);
		const id = old ? await q.val('UPDATE forum_threads SET etwin_id = $2, last_post_at = $3 WHERE id = $1 RETURNING id', old, t.id, p.ctime)
			: await q.val('INSERT INTO forum_threads (title, player, etwin_id, last_post_at) VALUES ($1, $2, $3, $4) ON CONFLICT (etwin_id) DO UPDATE SET player = $2 RETURNING id', t.title, me.id, t.id, p.ctime);
		await keep(q, id, p, asMine(me, p), text);
		return id;
	});
}
export async function etReply(me, thread, text) {
	const p = await send(me, 'threads/' + thread.etwin_id, { body: toMarktwin(text) });
	await transaction(async q => {
		await q.exec('UPDATE forum_threads SET last_post_at = $2 WHERE id = $1', thread.id, p.ctime);
		await keep(q, thread.id, p, asMine(me, p), text);
	});
}
export async function etEdit(me, message, text) {
	const p = await send(me, 'posts/' + message.etwin_id, { last_revision_id: message.etwin_version, content: toMarktwin(text), comment: null }, 'PATCH');
	await keep(db, message.thread, p, asMine(me, p), text);
}
