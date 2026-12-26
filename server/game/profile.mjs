import { CardType } from '../../src/js/common/CardType.js';
import { DFruit } from '../../src/js/common/DFruit.js';
import { ETERNALTWIN } from '../config.mjs';
import { db } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { avatarUrl } from './players.mjs';
import { DISCOVERED, QUESTS, titles } from './quests.mjs';
import { PERIODS } from './scores.mjs';

export async function playerPage(me, id) {
	const j = Number.isInteger(id) && await db.one('SELECT * FROM players WHERE id = $1', id);
	if (!j) throw new HttpError('Ce joueur n\'existe pas.', 404);
	const report = await db.one(`SELECT COUNT(*)::int AS games, COALESCE(MAX(score), 0) AS record, COALESCE(SUM(fruits), 0)::int AS eaten,
		COALESCE(SUM(duration), 0)::bigint AS duration FROM games WHERE player = $1 AND state = 'done'`, id);
	return {
		id, pseudo: j.pseudo, avatar: avatarUrl(id, j.avatar), custom: j.avatar > 0, created_at: j.created_at, lotteries: j.lotteries, tournaments: j.tournaments, ...report,
		place: report.record ? 1 + await db.val('SELECT COUNT(*)::int FROM players j WHERE NOT banned AND EXISTS (SELECT 1 FROM games WHERE player = j.id AND state = \'done\' AND score > $1)', report.record) : null,
		messages: await db.val('SELECT COUNT(*)::int FROM forum_posts WHERE player = $1', id),
		titles: await titles(db, id),
		quests: await db.val('SELECT COUNT(*)::int FROM quests WHERE player = $1', id),
		totalQuests: QUESTS.length,
		cards: await db.all('SELECT type, n FROM cards WHERE player = $1 AND n > 0 ORDER BY type', id),
		totalCards: Object.keys(CardType).length,
		fruits: await db.all('SELECT fruit, n FROM fruits WHERE player = $1 AND n >= $2 ORDER BY fruit', id, DISCOVERED),
		totalFruits: DFruit.MAX,
		best: await Promise.all([...PERIODS, 'TRUE'].map(p => db.all(`SELECT p.id, p.score, p.ended_at, p.hand FROM games p WHERE p.player = $1 AND p.state = 'done' AND ${p} ORDER BY p.score DESC, p.id LIMIT 5`, id))),
		friends: (await db.all('SELECT j.id, j.pseudo, j.avatar FROM friends a JOIN players j ON j.id = a.friend WHERE a.player = $1 ORDER BY LOWER(j.pseudo) LIMIT 60', id))
			.map(a => ({ id: a.id, pseudo: a.pseudo, avatar: avatarUrl(a.id, a.avatar) })),
		me: me?.id === id,
		twinoid: j.twinoid,
		link: ETERNALTWIN.uri + 'settings',
		friend: !!me && !!await db.val('SELECT 1 FROM friends WHERE player = $1 AND friend = $2', me.id, id),
	};
}
