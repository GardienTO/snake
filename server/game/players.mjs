import { Data } from '../../src/js/common/Data.js';
import { BASE } from '../config.mjs';
import { db, transaction } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { day } from '../core/time.mjs';
import { addCards } from './cards.mjs';
import { settings } from './settings.mjs';

export const avatarUrl = (id, version) => BASE + (version ? `avatar/${id}?v=${version}` : 'img/avatar.gif');
export const isAdmin = j => !!j?.admin && !j.banned;
export const link = id => `${BASE}joueur?id=${id}`;

const addHistory = (q, player, n, label) => q.exec('INSERT INTO wallet_history (player, n, label) VALUES ($1, $2, $3)', player, n, label);
// Vrai si le joueur avait de quoi payer
export async function pay(q, player, price, label) {
	if (!await q.exec('UPDATE players SET tokens = tokens - $2 WHERE id = $1 AND tokens >= $2', player, price)) return false;
	await addHistory(q, player, -price, label);
	return true;
}
export async function addTokens(q, player, n, label) {
	await q.exec('UPDATE players SET tokens = tokens + $2 WHERE id = $1', player, n);
	await addHistory(q, player, n, label);
}

export function createPlayer(name, etwin) {
	return transaction(async q => {
		let base = String(name).normalize('NFC').replace(/[^\p{L}\p{N}_ -]+/gu, '').trim().slice(0, 20);
		if (base.length < 2) base = 'Joueur';
		let pseudo = base;
		for (let i = 2; await q.val('SELECT 1 FROM players WHERE LOWER(pseudo) = LOWER($1)', pseudo); i++) pseudo = base.slice(0, 20 - String(i).length) + i;
		const id = await q.val('INSERT INTO players (pseudo, etwin_id) VALUES ($1, $2) RETURNING id', pseudo, etwin);
		await addTokens(q, id, settings.start, 'Cadeau de bienvenue');
		await addCards(q, id, Data.START_CARDS);
		return id;
	});
}

export const bonusReady = j => j.bonus_day !== day();
export async function claimBonus(player) {
	await transaction(async q => {
		if (!await q.exec('UPDATE players SET bonus_day = $2 WHERE id = $1 AND bonus_day IS DISTINCT FROM $2', player, day())) throw new HttpError('Bonus déjà reçu aujourd\'hui.');
		await addTokens(q, player, settings.bonus, 'Bonus quotidien');
	});
	return tokensPage(player, 1);
}

const PER_PAGE = 10;
export async function tokensPage(player, page) {
	const p = page >= 1 ? page : 1;
	const j = await db.one('SELECT tokens, bonus_day FROM players WHERE id = $1', player);
	const l = await db.all(`SELECT n, label, created_at FROM wallet_history WHERE player = $1 ORDER BY id DESC LIMIT ${PER_PAGE + 1} OFFSET $2`, player, (p - 1) * PER_PAGE);
	return { tokens: j.tokens, bonus: settings.bonus, ready: bonusReady(j), page: p, more: l.length > PER_PAGE, history: l.slice(0, PER_PAGE) };
}

// Niveau affiché dans les tournois (le jeu le divise par 10)
const rankOf = (tournaments, games) => Math.min(99, 10 + tournaments * 5 + Math.floor(games / 20));

export async function profile(q, id) {
	const j = await q.one(`SELECT id, pseudo, avatar, tournaments, (SELECT COUNT(*)::int FROM games WHERE player = players.id AND state = 'done') AS games FROM players WHERE id = $1`, id);
	return { _id: j.id, _name: j.pseudo, _avatar: avatarUrl(j.id, j.avatar), _rank: rankOf(j.tournaments, j.games) };
}

// L'image est déjà réduite par la page : un JPEG de 110 x 110
function isAvatarJpeg(b) {
	if (b.length > 60000 || b[0] !== 0xFF || b[1] !== 0xD8) return false;
	for (let i = 2; i + 9 < b.length && b[i] === 0xFF; i += 2 + b.readUInt16BE(i + 2))
		if (b[i + 1] >= 0xC0 && b[i + 1] <= 0xC2) return b.readUInt16BE(i + 5) === 110 && b.readUInt16BE(i + 7) === 110;
	return false;
}
export async function setAvatar(player, { image }) {
	if (image === null) {
		await transaction(async q => {
			await q.exec('DELETE FROM avatars WHERE player = $1', player);
			await q.exec('UPDATE players SET avatar = 0 WHERE id = $1', player);
		});
		return { ok: true };
	}
	const b = Buffer.from(String(image).replace(/^data:image\/jpeg;base64,/, ''), 'base64');
	if (!isAvatarJpeg(b)) throw new HttpError('Cette image ne convient pas.');
	await transaction(async q => {
		await q.exec('INSERT INTO avatars (player, image) VALUES ($1, $2) ON CONFLICT (player) DO UPDATE SET image = $2', player, b);
		await q.exec('UPDATE players SET avatar = $2 WHERE id = $1', player, Math.floor(Date.now() / 1000));
	});
	return { ok: true };
}
export const avatarImage = id => db.val('SELECT image FROM avatars WHERE player = $1', id);
