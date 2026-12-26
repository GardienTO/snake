// L'ancien Snake de Twinoid, d'après les archives publiques d'Eternaltwin : un souvenir sur la fiche, sans effet sur le jeu
import { DFruit } from '../../src/js/common/DFruit.js';
import { total } from '../../src/js/common/Rewards.js';
import { db } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { request } from '../core/eternaltwin.mjs';
import { avatarUrl } from './players.mjs';
import { DISCOVERED } from './quests.mjs';

const SITE = 33;     // snake.muxxu.com
const TITLES = {
	questa_0: 'Serpentin', questa_1: 'HippoGlouton', questb_0: 'Apprenti fructologue', questc_0: 'Comptable', questd_0: 'Constrictor',
	queste_0: 'Frutivorace', questf_0: 'Obnubilé', collec_0: 'Cartophile', lot_0: 'Gros chanceux', lot_1: 'Bordé de nouilles', wdraft_0: 'Fortiche', wdraft_1: 'Trop balèze',
};
const toInt = v => Math.max(0, Math.trunc(Number(v)) || 0);
// Chaque fruit a son code : a, b… z, aa, ab… km
const fruitOf = code => /^[a-z]{1,2}$/.test(code) ? [...code].reduce((n, c) => n * 26 + c.charCodeAt(0) - 96, 0) - 1 : -1;
const arr = l => Array.isArray(l) ? l : [];

const read = path => request(path).catch(e => {
	if (e.response === 404) return null;
	throw new HttpError('Eternaltwin ne répond pas : réessayez dans un instant.', 503);
});

function summarize(name, { stats, rewards }) {
	const counts = new Map(arr(stats).map(s => [String(s?.stat_key), toInt(s?.score)]));
	const earned = [...new Set(arr(rewards).map(r => String(r?.achievement_key).replace(/^\d+_/, '')))];
	const eaten = [...counts].filter(([k]) => fruitOf(k) >= 0 && fruitOf(k) < DFruit.MAX).map(([, n]) => n);
	const titles = Object.keys(TITLES).filter(k => earned.includes(k)).map(k => TITLES[k]);
	const images = earned.filter(k => k.endsWith('_0')).map(k => fruitOf(k.slice(0, -2))).filter(f => f >= 0 && f < DFruit.MAX);
	return {
		name, points: total(titles, images.length), titles, images, eaten: eaten.reduce((a, b) => a + b, 0), discovered: eaten.filter(n => n >= DISCOVERED).length,
		lotteries: counts.get('lot') ?? 0, tournaments: counts.get('wdraft') ?? 0,
	};
}

export async function importTwinoid(player) {
	const account = (await read('api/v1/users/' + await db.val('SELECT etwin_id FROM players WHERE id = $1', player)))?.links?.twinoid?.current?.user;
	if (!/^\d{1,12}$/.test(account?.id)) throw new HttpError('Votre compte Eternaltwin n\'est relié à aucun compte Twinoid. Reliez-le dans vos réglages sur Eternaltwin, puis recommencez.', 409);
	const shown = account.display_name?.current?.value ?? account.display_name;
	const name = typeof shown === 'string' ? shown.replaceAll('\0', '').slice(0, 40) : '';
	const r = await read(`api/v1/archive/twinoid/users/${account.id}/rewards/${SITE}`);
	if (!arr(r?.stats).length && !arr(r?.rewards).length) throw new HttpError(`Les archives d'Eternaltwin n'ont aucune statistique de Snake pour votre compte Twinoid${name && ` « ${name} »`}.`, 404);
	const twinoid = summarize(name, r);
	await db.exec('UPDATE players SET twinoid = $2 WHERE id = $1', player, JSON.stringify(twinoid));
	return { twinoid };
}

export async function removeTwinoid(player) {
	await db.exec('UPDATE players SET twinoid = NULL WHERE id = $1', player);
	return { ok: true };
}

// À points égaux, le plus de fruits mangés
export const twinoidRanking = async () => (await db.all(`SELECT id, pseudo, avatar, (twinoid->>'points')::int AS points, (twinoid->>'eaten')::bigint AS eaten
	FROM players WHERE twinoid IS NOT NULL AND NOT banned ORDER BY points DESC, eaten DESC, id LIMIT 50`)).map(j => ({ ...j, avatar: avatarUrl(j.id, j.avatar) }));
