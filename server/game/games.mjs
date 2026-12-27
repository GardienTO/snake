// Une partie : la main est réservée au départ, puis le score est recalculé par le serveur à partir des commandes
import { Data } from '../../src/js/common/Data.js';
import { DFruit } from '../../src/js/common/DFruit.js';
import { CardType } from '../../src/js/common/CardType.js';
import { db, transaction } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { clock, dateFr } from '../core/time.mjs';
import { CARDS, availableHand, playCards, random, validCard } from './cards.mjs';
import { profile } from './players.mjs';
import { judge } from './referee.mjs';
import { clues, inspect, tooFast } from './anticheat.mjs';
import { follow, followed, forget, sameCommands } from './live.mjs';
import { checkQuests } from './quests.mjs';

const HAND_MAX = 6;
const REC_MAX = 3e6;

export async function arenaPage(player) {
	return {
		_cards: await availableHand(db, player),
		_plays: await db.val('SELECT COUNT(*)::int FROM games WHERE player = $1', player),
		_favorites: await db.val('SELECT favorite FROM players WHERE id = $1', player) ?? [],
		_age: null, _draft: null, _me: await profile(db, player),
	};
}
export async function saveFavorites(player, { _hands: hands }) {
	if (!Array.isArray(hands) || hands.length > Data.FAVORITES_MAX || hands.some(h => checkHand(h))) throw new HttpError('Ces mains ne peuvent pas être gardées.');
	await db.exec('UPDATE players SET favorite = $2 WHERE id = $1', player, JSON.stringify(hands));
	return { ok: true };
}

export function checkHand(cards, mojoMin = Data.MOJO_PLAY) {
	if (!Array.isArray(cards) || !cards.length || cards.length > HAND_MAX || !cards.every(validCard)) return -1;
	if (cards.length > 1 && cards.includes(CardType.TRAINING)) return -2;
	const mojo = cards.reduce((s, t) => s + CARDS[t].mojo, 0);
	return mojo < mojoMin || mojo > Data.MOJO_PLAY ? -2 : 0;
}

// Page ouverte avant une mise à jour du jeu : ses parties ne se rejoueraient pas
export function checkVersion(v) {
	if (v !== Data.GAME_VERSION) throw new HttpError('Snake a été mis à jour : rechargez la page pour jouer.', 409);
}

export const openGame = async (q, player, cards, tournament = null) => {
	const seed = random(1e9);
	const id = await q.val('INSERT INTO games (player, tournament, seed, hand, version, started_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
		player, tournament, seed, JSON.stringify(cards), Data.GAME_VERSION, new Date(clock.now()).toISOString());
	if (!cards.includes(CardType.TRAINING)) follow(id, player);
	return { _id: id, _cards: cards, _gid: seed, _v: Data.GAME_VERSION };
};

// _id négatif : codes d'erreur attendus par le jeu
export async function start(player, { _cards, _v }) {
	checkVersion(_v);
	const e = checkHand(_cards);
	if (e) return { _id: e };
	try {
		return await transaction(async q => {
			if (!await playCards(q, player, _cards)) throw new HttpError('cards');
			return openGame(q, player, _cards);
		});
	} catch (x) {
		if (x instanceof HttpError) return { _id: -3 };
		throw x;
	}
}

const pending = new Map();

// Le jeu renvoie sa demande tant qu'il n'a pas de réponse : un seul arbitrage par partie
export function finish(player, sending) {
	const id = sending?._id;
	if (!Number.isInteger(id)) throw new HttpError('Partie inconnue.');
	const key = player + ':' + id;
	let p = pending.get(key);
	if (!p) {
		if ([...pending.keys()].filter(k => k.startsWith(player + ':')).length >= 5) throw new HttpError('Trop de parties à vérifier en même temps.', 429);
		p = conclude(player, id, sending).then(r => (forget(id), r)).finally(() => pending.delete(key));
		pending.set(key, p);
	}
	return p;
}

async function conclude(player, id, { _record, _score, _control }) {
	const p = await db.one('SELECT *, (SELECT state FROM tournaments t WHERE t.id = games.tournament) AS tournament_state FROM games WHERE id = $1 AND player = $2', id, player);
	const receivedAt = clock.now();
	if (!p) throw new HttpError('Partie inconnue.', 404);
	if (p.state !== 'running') return p.response;
	const settle = async (state, response, note = null) => {
		await db.exec('UPDATE games SET state = $2, ended_at = now(), response = $3, note = $4 WHERE id = $1 AND state = \'running\'', id, state, JSON.stringify(response), note);
		return response;
	};
	if (p.hand.includes(CardType.TRAINING)) return settle('training', { _progression: [], _err: 0 });
	if (p.tournament && p.tournament_state !== 'play') return settle('refused', { _progression: [], _err: -1 });
	const refuse = reason => {
		console.warn(`Snake : partie ${id} du joueur ${player} refusée (${reason}).`);
		return settle('refused', { _progression: [], _err: -2 }, reason);
	};
	if (typeof _record !== 'string' || _record.length > REC_MAX) return refuse('enregistrement illisible');
	// Le moins cher d'abord : une partie impossible ne prend pas le temps d'un arbitre
	const elapsed = receivedAt - new Date(p.started_at), x = inspect(_record, p.hand);
	if (x.reason) return refuse(x.reason);
	if (tooFast(x.frames, elapsed)) return refuse('jouée plus vite que le temps réel');
	const live = followed(id);
	if (live?.fast) return refuse('envoyée plus vite que le temps réel');
	if (live && !sameCommands(live, x.commands)) return refuse('commandes changées après coup');
	let b = null;
	try {
		b = await judge({ seed: p.seed, hand: p.hand, version: p.version, rec: _record }, player);
	} catch (e) {
		console.error(`Snake : partie ${id} non arbitrée :`, e.message);
	}
	if (!b) return refuse('non rejouable');
	if (b.score !== _score) return refuse(`score annoncé ${Number(_score)}, rejoué ${b.score}`);
	return save(p, b, _record, clues(x, _control, live));
}

// Le meilleur score du site est toujours regardé, une fois qu'assez de parties lui donnent un sens
const RECORD_AFTER = 100;
const isRecord = async (q, score) => {
	const { best, enough } = await q.one(`SELECT (SELECT MAX(score) FROM games WHERE state = 'done') AS best,
		(SELECT COUNT(*) FROM (SELECT 1 FROM games WHERE state = 'done' LIMIT $1) l) >= $1 AS enough`, RECORD_AFTER);
	return enough && score > best;
};

const level = n => DFruit.EXPLIMIT.filter(l => n >= l).length;

function save(p, b, rec, note) {
	return transaction(async q => {
		if (p.tournament && await q.val('SELECT state FROM tournaments WHERE id = $1 FOR SHARE', p.tournament) !== 'play') {
			const r = { _progression: [], _err: -1 };
			await q.exec('UPDATE games SET state = \'refused\', ended_at = now(), response = $2 WHERE id = $1', p.id, JSON.stringify(r));
			return r;
		}
		const eaten = new Map();
		for (const f of b.fruits) eaten.set(f, (eaten.get(f) || 0) + 1);
		const progress = [];
		for (const [f, n] of [...eaten].sort((x, y) => x[0] - y[0])) {
			const total = await q.val('INSERT INTO fruits (player, fruit, n) VALUES ($1, $2, $3) ON CONFLICT (player, fruit) DO UPDATE SET n = fruits.n + $3 RETURNING n', p.player, f, n);
			if (level(total) > level(total - n)) progress.push({ _id: f, _lvl: level(total) });
		}
		const response = { _progression: progress, _err: 0 };
		if (await isRecord(q, b.score)) note = [note, 'nouveau record du site'].filter(Boolean).join(', ');
		await q.exec('UPDATE games SET state = \'done\', ended_at = now(), score = $2, fruits = $3, duration = $4, rec = $5, response = $6, note = $7 WHERE id = $1',
			p.id, b.score, b.fruits.length, b.frames * Data.MS_PER_FRAME, rec, JSON.stringify(response), note);
		if (p.tournament) await q.exec('UPDATE tournament_players SET score = GREATEST(score, $3) WHERE tournament = $1 AND player = $2', p.tournament, p.player, b.score);
		await checkQuests(q, p.player, b.score);
		return response;
	});
}

export async function replayPage(id) {
	const p = Number.isInteger(id) && await db.one('SELECT * FROM games WHERE id = $1 AND state = \'done\'', id);
	if (!p) throw new HttpError('Cette partie n\'existe pas.', 404);
	return { _id: p.id, _hand: p.hand, _sid: p.seed, _v: p.version, _rec: p.rec, _player: await profile(db, p.player), _score: p.score, _dateString: dateFr(p.ended_at) };
}

export async function fruitsPage(player) {
	const l = Array(DFruit.MAX).fill(0);
	for (const r of await db.all('SELECT fruit, n FROM fruits WHERE player = $1', player)) l[r.fruit] = r.n;
	return { _list: l };
}
