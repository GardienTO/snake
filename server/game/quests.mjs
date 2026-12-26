// Quêtes d'origine : une carte offerte pour chacune (elle sort aussi dans les tirages)
import { DFruit } from '../../src/js/common/DFruit.js';
import { CardType } from '../../src/js/common/CardType.js';
import { db } from '../core/db.mjs';
import { addCards } from './cards.mjs';

const POKARAN = DFruit.LIST.findIndex(f => f.rank === 0);
export const DISCOVERED = DFruit.EXPLIMIT[0];

export const QUESTS = [
	{ card: CardType.FEATHER, desc: 'Dépasser 20000 points en une partie', title: 'Serpentin', ok: s => s.record > 20000 },
	{ card: CardType.TONGUE, desc: 'Dépasser 100000 points en une partie', title: 'HippoGlouton', ok: s => s.record > 100000 },
	{ card: CardType.TRONCONNEUSE, desc: 'Découvrir 100 fruits dans l\'encyclopéfruit', title: 'Apprenti fructologue', ok: s => s.discovered >= 100 },
	{ card: CardType.LOUD_SPEAKER, desc: 'Obtenir un score exact de 30000 points', title: 'Comptable', ok: s => s.exact },
	{ card: CardType.RAINBOW, desc: 'Dépasser 300000 points en une partie', title: 'Constrictor', ok: s => s.record > 300000 },
	{ card: CardType.KAZOO, desc: 'Découvrir 300 fruits dans l\'encyclopéfruit', title: 'Frutivorace', ok: s => s.discovered >= 300 },
	{ card: CardType.BOUNTY, desc: 'Avaler 1000 pokarans', title: 'Obnubilé', ok: s => s.pokarans >= 1000 },
];

export async function checkQuests(q, player, score) {
	const s = await q.one(`SELECT (SELECT COALESCE(MAX(score), 0) FROM games WHERE player = $1 AND state = 'done') AS record,
		(SELECT COUNT(*)::int FROM fruits WHERE player = $1 AND n >= $2) AS discovered,
		(SELECT COALESCE(SUM(n), 0)::int FROM fruits WHERE player = $1 AND fruit = $3) AS pokarans`, player, DISCOVERED, POKARAN);
	s.record = Math.max(s.record, score);
	s.exact = score === 30000;
	for (const u of QUESTS)
		if (u.ok(s) && await q.exec('INSERT INTO quests (player, card) VALUES ($1, $2) ON CONFLICT DO NOTHING', player, u.card)) await addCards(q, player, [u.card]);
}

export async function questsPage(q, player) {
	const completed = new Set((await q.all('SELECT card FROM quests WHERE player = $1', player)).map(r => r.card));
	const l = QUESTS.map(u => ({ _id: u.card, _desc: u.desc, _success: completed.has(u.card), _visible: true }));
	// L'écran a huit cases
	while (l.length < 8) l.push({ _id: 0, _desc: '', _success: false, _visible: false });
	return { _list: l };
}
export async function titles(q, player) {
	const completed = new Set((await q.all('SELECT card FROM quests WHERE player = $1', player)).map(r => r.card));
	const j = await q.one('SELECT lotteries, tournaments, (SELECT COUNT(*)::int FROM cards WHERE player = $1 AND n > 0) AS cards FROM players WHERE id = $1', player);
	return [
		...QUESTS.filter(u => completed.has(u.card)).map(u => u.title),
		j.lotteries >= 1 && 'Gros chanceux', j.lotteries >= 3 && 'Bordé de nouilles',
		j.tournaments >= 1 && 'Fortiche', j.tournaments >= 5 && 'Trop balèze',
		j.cards >= Object.keys(CardType).length && 'Cartophile',
	].filter(Boolean);
}

// Récompenses gagnées depuis la dernière fois. La toute première, on les note sans annoncer les anciennes
export async function newRewards(player) {
	const all = await titles(db, player), seen = await db.val('SELECT rewards FROM players WHERE id = $1', player);
	const l = all.filter(t => !seen?.includes(t));
	if (seen && !l.length) return [];
	// Deux pages ouvertes ensemble : une seule les annonce
	const noted = await db.exec('UPDATE players SET rewards = $2 WHERE id = $1 AND rewards IS NOT DISTINCT FROM $3::jsonb', player, JSON.stringify([...seen ?? [], ...l]), seen && JSON.stringify(seen));
	return seen && noted ? l : [];
}
