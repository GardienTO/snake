// Commentaires sous un replay : lisibles par tous, écrits par les joueurs, effacés par leur auteur ou la modération
import { db, transaction } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { checkId, clean, mentionsIn, prepare, throttle } from './forum.mjs';
import { avatarUrl, isAdmin } from './players.mjs';
import { hasRoll } from '../../src/js/common/dice.js';

const PER_PAGE = 20, TEXT_MAX = 1000;

const read = (q, where, ...params) => q.all(`SELECT c.id, c.text, c.created_at, c.player, j.pseudo, j.avatar, j.admin,
	(SELECT COALESCE(MAX(score), 0) FROM games WHERE player = j.id AND state = 'done') AS record
	FROM comments c JOIN players j ON j.id = c.player WHERE ${where} ORDER BY c.id DESC LIMIT ${PER_PAGE}`, ...params);
// Comme au forum, l'auteur ne peut pas effacer un tirage pour le recommencer
const canErase = (me, c) => isAdmin(me) || me?.id === c.player && !hasRoll(c.text);
const show = async (q, me, l) => ({
	comments: l.map(c => ({ ...c, avatar: avatarUrl(c.player, c.avatar), deletable: canErase(me, c) })),
	mentions: await mentionsIn(q, l.map(c => c.text)),
});

// Les derniers, du plus ancien au plus récent, et le nombre de ceux qui restent avant ; before : avant ce commentaire
export async function commentsOf(me, game, before = 2 ** 31 - 1) {
	const [n, l] = await Promise.all([
		db.val('SELECT COUNT(*)::int FROM comments WHERE game = $1 AND id < $2', game, before),
		read(db, 'c.game = $1 AND c.id < $2', game, before),
	]);
	return { older: n - l.length, ...await show(db, me, l.reverse()) };
}

export const COMMENTS = {
	async list(me, { game, before }) {
		return commentsOf(me, checkId(game), before === undefined ? before : checkId(before));
	},
	async add(me, { game, text }) {
		const t = clean(text, TEXT_MAX, true);
		if (!t) throw new HttpError('Commentaire vide.');
		return transaction(async q => {
			await throttle(q, me, 'comments');
			if (!await q.val('SELECT 1 FROM games WHERE id = $1 AND state = \'done\'', checkId(game))) throw new HttpError('Cette partie n\'existe pas.', 404);
			const id = await q.val('INSERT INTO comments (game, player, text) VALUES ($1, $2, $3) RETURNING id', game, me.id, await prepare(q, me, t));
			return show(q, me, await read(q, 'c.id = $1', id));
		});
	},
	async erase(me, { id }) {
		const c = await db.one('SELECT player, text FROM comments WHERE id = $1', checkId(id));
		if (!c) throw new HttpError('Ce commentaire n\'existe pas (ou plus).', 404);
		if (!canErase(me, c)) throw new HttpError(me.id === c.player ? 'Un commentaire avec un tirage ne peut pas être effacé.' : 'Vous ne pouvez pas toucher à ce commentaire.', 403);
		await db.exec('DELETE FROM comments WHERE id = $1', id);
		return { ok: true };
	},
};
