// Jeux de rôle et fruits du forum : le tirage est fait ici et écrit dans le message
import { randomInt } from 'node:crypto';
import { HttpError } from '../core/errors.mjs';
import { DFruit } from '../../src/js/common/DFruit.js';
import { CODE, ROLL_RE } from '../../src/js/common/dice.js';

const pickFrom = l => l[randomInt(l.length)];
const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 'Valet', 'Dame', 'Roi', 'As'], SUITS = ['Trèfle', 'Pique', 'Cœur', 'Carreau'];
const ROLL = {
	lettre: () => pickFrom('ABCDEFGHIJKLMNOPQRSTUVWXYZ'),
	consonne: () => pickFrom('BCDFGHJKLMNPQRSTVWXZ'),
	voyelle: () => pickFrom('AEIOUY'),
	pfc: () => pickFrom(['Pierre', 'Papier', 'Ciseaux']),
	pf: () => pickFrom(['Pile', 'Face']),
	carte: () => `${pickFrom(VALUES)} de ${pickFrom(SUITS)}`,
};

// Un résultat tapé à la main est tiré à nouveau ; seuls restent ceux du message d'avant
export function draw(text, before = '') {
	const kept = before.match(ROLL_RE) ?? [];
	const reroll = (m, code) => {
		const i = kept.indexOf(m), name = code.toLowerCase();
		if (i >= 0) return kept.splice(i, 1)[0];
		return `{${name}=${ROLL[name]?.() ?? 1 + randomInt(Number(name.slice(1)))}}`;
	};
	return text.replace(ROLL_RE, reroll).replace(CODE, reroll);
}

// {fruit=12} montre un fruit : seulement ceux que l'auteur a mangés 500 fois, 30 au plus
const THRESHOLD = DFruit.EXPLIMIT.at(-1), FRUITS_MAX = 30;
async function filterFruits(q, player, text) {
	if (!text.includes('{fruit=')) return text;
	const own = new Set((await q.all('SELECT fruit FROM fruits WHERE player = $1 AND n >= $2', player, THRESHOLD)).map(f => f.fruit));
	let n = 0;
	return text.replace(/\{fruit=(\d{1,3})\}/g, (m, f) => own.has(+f) && n++ < FRUITS_MAX ? `{fruit=${+f}}` : '').trim();
}
export async function keepFruits(q, player, text) {
	const t = await filterFruits(q, player, text);
	if (!t) throw new HttpError('Il faut avoir mangé ce fruit ' + THRESHOLD + ' fois, toutes parties confondues, pour le montrer.');
	return t;
}
// Message écrit ailleurs : un tirage n'y vaut rien, il reste un simple texte
export const copy = (q, player, text) => filterFruits(q, player, text.replace(ROLL_RE, '[$1 : $2]'));
