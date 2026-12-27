import { ScoreSection } from '../../src/js/common/Protocol.js';
import { CardType } from '../../src/js/common/CardType.js';
import { db } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { day } from '../core/time.mjs';
import { TIMEZONE } from '../config.mjs';
import { etwinFriends } from './friends.mjs';
import { avatarUrl } from './players.mjs';
import { twinoidRanking } from './twinoid.mjs';

const MAX = 200;
const score = r => ({ _score: r.score, _replayId: r.id, _cards: r.hand });
const line = r => ({ _name: r.pseudo, _avatar: avatarUrl(r.player, r.avatar), _score: [score(r)] });

// Meilleure partie de chaque joueur ; « where » porte sur p (games), les paramètres commencent à $1
const best = (where, ...params) => db.all(`SELECT m.*, g.hand FROM (
	SELECT b.*, j.pseudo, j.avatar FROM (SELECT DISTINCT ON (p.player) p.id, p.player, p.score FROM games p WHERE p.state = 'done' AND ${where} ORDER BY p.player, p.score DESC, p.id) b
	JOIN players j ON j.id = b.player WHERE NOT j.banned ORDER BY b.score DESC, b.id LIMIT ${MAX}) m JOIN games g ON g.id = m.id ORDER BY m.score DESC, m.id`, ...params);

export async function scoresPage(player) {
	const s = [ScoreSection.SS_GROUP('tous les joueurs'), ScoreSection.SS_FRIENDS, ScoreSection.SS_ARCHIVE, ScoreSection.SS_TOP];
	const l = await db.all(`SELECT t.id FROM tournaments t WHERE t.day = $1 AND t.state IN ('play', 'done') ORDER BY t.id LIMIT 6`, day());
	l.forEach((t, i) => s.push(ScoreSection.SS_DRAFT(t.id, i)));
	s.push(ScoreSection.SS_RAINBOW);
	return { _sections: s, _me: await db.val('SELECT pseudo FROM players WHERE id = $1', player), _olds: await twinoidRanking() };
}

// Périodes du classement : semaine, mois et année en cours, à l'heure du site
export const PERIODS = ['week', 'month', 'year'].map(u => `p.ended_at >= date_trunc('${u}', now() AT TIME ZONE '${TIMEZONE}') AT TIME ZONE '${TIMEZONE}'`);
async function periods(where, ...params) {
	const players = new Map();
	for (const [i, period] of PERIODS.entries()) {
		const l = await best(`${where} AND ${period}`, ...params);
		for (const r of l) {
			if (!players.has(r.player)) players.set(r.player, { _name: r.pseudo, _avatar: avatarUrl(r.player, r.avatar), _score: [null, null, null] });
			players.get(r.player)._score[i] = score(r);
		}
	}
	return [...players.values()];
}

export async function ranking(me, section) {
	const player = me.id;
	let l;
	switch (section?.i) {
		case ScoreSection.SS_GROUP.i: l = await periods('TRUE'); break;
		case ScoreSection.SS_TOP.i: l = (await best('TRUE')).map(line); break;
		case ScoreSection.SS_FRIENDS.i: 
			l = await periods('(p.player = $1 OR p.player IN (SELECT friend FROM friends WHERE player = $1 UNION SELECT id FROM players WHERE etwin_id = ANY($2::uuid[])))', player, await etwinFriends(me));
			break;
		case ScoreSection.SS_ARCHIVE.i:
			l = (await db.all(`SELECT p.id, p.player, p.score, p.hand, j.pseudo, j.avatar FROM games p JOIN players j ON j.id = p.player
				WHERE p.player = $1 AND p.state = 'done' ORDER BY p.id DESC LIMIT ${MAX}`, player)).map(line);
			break;
		case ScoreSection.SS_RAINBOW.i:
			l = (await best(`p.hand @> '[${CardType.RAINBOW}]' AND p.ended_at >= date_trunc('day', now() AT TIME ZONE '${TIMEZONE}') AT TIME ZONE '${TIMEZONE}'`)).map(line);
			break;
		case ScoreSection.SS_DRAFT.i:
			if (!Number.isInteger(section.id)) throw new HttpError('Classement inconnu.');
			l = (await best('p.tournament = $1', section.id)).map(line);
			break;
		default: throw new HttpError('Classement inconnu.');
	}
	return { _list: l };
}
