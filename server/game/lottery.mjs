import { db, transaction } from '../core/db.mjs';
import { addDays, day } from '../core/time.mjs';
import { addCards, drawDailyCard, random } from './cards.mjs';
import { link } from './players.mjs';

// Tire les loteries des jours passés et prépare celle du jour
export async function runLottery() {
	const j = day();
	const past = await db.all('SELECT day FROM lotteries WHERE NOT drawn AND day < $1 ORDER BY day', j);
	for (const p of past) await transaction(async q => {
		const l = await q.one('SELECT * FROM lotteries WHERE day = $1 AND NOT drawn FOR UPDATE', p.day);
		if (!l) return;
		const tickets = await q.all('SELECT player, n FROM tickets WHERE day = $1 ORDER BY player', p.day);
		const total = tickets.reduce((s, t) => s + t.n, 0);
		let winner = null;
		if (total) {
			let n = random(total);
			winner = tickets.find(t => (n -= t.n) < 0).player;
			await addCards(q, winner, [l.card]);
			await q.exec('UPDATE players SET lotteries = lotteries + 1 WHERE id = $1', winner);
		}
		await q.exec('UPDATE lotteries SET drawn = TRUE, winner = $2 WHERE day = $1', p.day, winner);
	});
	await db.exec('INSERT INTO lotteries (day, card) VALUES ($1, $2) ON CONFLICT (day) DO NOTHING', j, drawDailyCard());
	return j;
}

export async function lotteryState(player) {
	const j = await runLottery();
	const l = await db.one(`SELECT card, (SELECT COALESCE(SUM(n), 0)::int FROM tickets WHERE day = $1) AS sold,
		(SELECT COALESCE(SUM(n), 0)::int FROM tickets WHERE day = $1 AND player = $2) AS mine FROM lotteries WHERE day = $1`, j, player);
	const g = await db.one('SELECT j.id, j.pseudo FROM lotteries l JOIN players j ON j.id = l.winner WHERE l.day = $1', addDays(j, -1));
	return { card: l.card, sold: l.sold, mine: l.mine, winner: g ? { _name: g.pseudo, _url: link(g.id) } : { _name: 'personne', _url: '#' } };
}
