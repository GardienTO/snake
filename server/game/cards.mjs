// Collection de cartes : possession, usage du jour, tirages
import crypto from 'node:crypto';
import { Data } from '../../src/js/common/Data.js';
import { CardType } from '../../src/js/common/CardType.js';
import { day } from '../core/time.mjs';
import { settings } from './settings.mjs';

export const random = n => crypto.randomInt(n);
export const pickRandom = l => l[random(l.length)];
export const CARDS = Data.CARDS;
export const validCard = t => Number.isInteger(t) && t >= 0 && t < CARDS.length;

// Toutes les cartes se tirent, sauf Essai que tout le monde a dès le départ
const FOR_SALE = { C: [], U: [], R: [] };
CARDS.forEach((c, t) => {
	if (t !== CardType.TRAINING) FOR_SALE[c.freq].push(t);
});

export async function addCards(q, player, types) {
	const n = new Map();
	for (const t of types) n.set(t, (n.get(t) || 0) + 1);
	for (const [t, k] of n)
		await q.exec('INSERT INTO cards (player, type, n) VALUES ($1, $2, $3) ON CONFLICT (player, type) DO UPDATE SET n = cards.n + $3', player, t, k);
}

export const owned = (q, player) => q.all(
	'SELECT type, n, CASE WHEN played_on = $2 THEN played ELSE 0 END AS played FROM cards WHERE player = $1 AND n > 0 ORDER BY type', player, day());

// Une entrée par exemplaire, comme les attend l'écran de sélection
export async function availableHand(q, player) {
	const l = [];
	for (const c of await owned(q, player))
		for (let i = 0; i < c.n; i++) l.push({ _type: c.type, _available: c.type === CardType.TRAINING || i < c.n - c.played });
	return l;
}

// Marque les cartes comme jouées aujourd'hui ; faux s'il en manque une. La carte Essai ne s'use pas
export async function playCards(q, player, types) {
	const j = day();
	for (const t of types) {
		if (t === CardType.TRAINING) {
			if (await q.val('SELECT 1 FROM cards WHERE player = $1 AND type = $2 AND n > 0', player, t)) continue;
			return false;
		}
		const n = await q.exec(`UPDATE cards SET played = CASE WHEN played_on = $3 THEN played + 1 ELSE 1 END, played_on = $3
			WHERE player = $1 AND type = $2 AND n > CASE WHEN played_on = $3 THEN played ELSE 0 END`, player, t, j);
		if (!n) return false;
	}
	return true;
}

const drawFrom = (freq, positives, except) => {
	const l = FOR_SALE[freq].filter(t => (!positives || CARDS[t].mojo > 0) && !except?.has(t));
	return pickRandom(l);
};
export function drawCard(positives = false) {
	const d = random(100);
	return drawFrom(d < settings.rare ? 'R' : d < settings.rare + settings.uncommon ? 'U' : 'C', positives);
}
export function drawPack(positives = false) {
	const taken = new Set();
	for (const f of 'CCCCCCUUUR') taken.add(drawFrom(f, positives, taken));
	const l = [...taken];
	for (let i = l.length - 1; i > 0; i--) {
		const k = random(i + 1);
		[l[i], l[k]] = [l[k], l[i]];
	}
	return l;
}
export const drawDailyCard = () => pickRandom([...FOR_SALE.U, ...FOR_SALE.R]);
