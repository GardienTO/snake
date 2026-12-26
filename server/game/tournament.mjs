// Tournoi : 2 à 6 inscrits, un draft de 10 cartes où les paquets tournent, puis une heure pour faire le meilleur score.
// Les drafts en cours vivent en mémoire et sont recopiés en base à chaque coup : ils survivent à un redémarrage.
import { DraftCmd, DraftMsg, DraftStep } from '../../src/js/common/Protocol.js';
import { BASE } from '../config.mjs';
import { db, transaction } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { addDays, clock, day, instant } from '../core/time.mjs';
import { addCards, drawPack, pickRandom } from './cards.mjs';
import { addTokens, pay, profile } from './players.mjs';
import { checkHand, checkVersion, openGame } from './games.mjs';
import { settings } from './settings.mjs';

const CARDS = 10, ENTRY_LABEL = 'Inscription au tournoi';
const live = new Map();   // id -> { id, state, deadline, places, seats: [{ player, profile, cards, queue, deadline, links }] }

// Une opération à la fois : deux inscriptions ou deux choix ne se croisent pas
let last = Promise.resolve();
const alone = f => {
	const r = last.then(f);
	last = r.catch(() => { });
	return r;
};

const seat = (player, f, cards = []) => ({ player, profile: f, cards, queue: [], deadline: null, links: new Set() });
const players = t => t.seats.map(s => ({
	_data: s.profile, _cards: s.cards.length, _packs: t.state === 'signup' ? 1 : s.queue.length, _score: 0, _cardDetails: [], _per: s.deadline,
}));
const seatOf = player => {
	for (const t of live.values()) {
		const s = t.seats.find(x => x.player === player);
		if (s) return [t, s];
	}
	return null;
};
const send = (s, msg) => {
	for (const ws of s.links) if (ws.readyState === 1) ws.send(JSON.stringify(msg));
};

function schedule(now = clock.now()) {
	const j = day(now);
	const opening = instant(j, settings.open), closing = instant(j, settings.close);
	const open = !settings.closed && now >= opening && now < closing;
	return { open, close: closing, next: now < opening ? opening : instant(addDays(j, 1), settings.open) };
}

const prizes = () => [settings.prize1, settings.prize2, settings.prize3];

const current = (q, player) => q.one(`SELECT t.id, t.state, t.deadline, tp.cards FROM tournament_players tp JOIN tournaments t ON t.id = tp.tournament
	WHERE tp.player = $1 AND t.state IN ('signup', 'draft', 'play') ORDER BY t.id DESC LIMIT 1`, player);

export async function tournamentPage(player) {
	const h = schedule();
	const page = { _cards: [], _plays: 1000, _age: null, _me: await profile(db, player) };
	const draft = (_step, _timeLimit, players = settings.places, _players = []) => ({
		...page, _rules: { hours: [settings.open, settings.close], signup: settings.signup, places: players, prizes: prizes() },
		_draft: { _tid: 0, _step, _players, _serverUrl: BASE + 'ws', _pKey: '', _timeLimit },
	});
	const t = await current(db, player);
	if (t?.state === 'play' && new Date(t.deadline) > clock.now()) {
		page._cards = t.cards.map(c => ({ _type: c.t, _available: !c.j }));
		const l = await db.all('SELECT player, cards, score FROM tournament_players WHERE tournament = $1 ORDER BY place', t.id);
		const players = await Promise.all(l.map(async s => ({
			_data: await profile(db, s.player), _cards: s.cards.filter(c => !c.j).length, _packs: 0, _score: s.score,
			_cardDetails: s.cards.map(c => ({ _type: c.t, _available: !c.j })), _per: null,
		})));
		return draft(DraftStep.DST_PLAY(players), +new Date(t.deadline), l.length);
	}
	if (t && t.state !== 'play') return draft(DraftStep.DST_DRAFT, +new Date(t.deadline), live.get(t.id)?.places);
	if (!h.open) return draft(DraftStep.DST_WAIT, h.next);
	const wait = [...live.values()].find(v => v.state === 'signup');
	return draft(DraftStep.DST_SUBSCRIBE, h.close, wait?.places, wait?.seats.map(s => s.profile));
}

export const subscribe = player => alone(async () => {
	const h = schedule();
	if (!h.open) return DraftMsg.MSG_SUBSCRIBE(false, false, true);
	if (await current(db, player)) return DraftMsg.MSG_SUBSCRIBE(true, false, false);
	let t = [...live.values()].find(v => v.state === 'signup');
	const f = await profile(db, player);
	const id = await transaction(async q => {
		if (!await pay(q, player, settings.signup, ENTRY_LABEL)) return null;
		const id = t?.id ?? await q.val('INSERT INTO tournaments (state, day, deadline) VALUES (\'signup\', $1, $2) RETURNING id', day(), new Date(h.close).toISOString());
		await q.exec('INSERT INTO tournament_players (tournament, player, place) VALUES ($1, $2, $3)', id, player, t?.seats.length ?? 0);
		return id;
	});
	if (id === null) return DraftMsg.MSG_SUBSCRIBE(false, true, false);
	if (!t) live.set(id, t = { id, state: 'signup', deadline: h.close, places: settings.places, seats: [] });
	t.seats.push(seat(player, f));
	for (const s of t.seats.slice(0, -1)) send(s, DraftMsg.MSG_NEW_PLAYER(players(t).at(-1)));
	if (t.seats.length >= t.places) await deal(t);
	return DraftMsg.MSG_SUBSCRIBE(true, false, false);
});

async function deal(t) {
	t.state = 'draft';
	t.deadline = clock.now() + 3600000;
	for (const s of t.seats) {
		s.queue = [drawPack()];
		startTimer(s);
	}
	await save(t);
	for (const s of t.seats) send(s, pack(s));
}
const startTimer = s => s.deadline = s.queue.length ? clock.now() + settings.choice * 1000 * (CARDS - s.cards.length) : null;
const pack = s => DraftMsg.MSG_PACK(s.queue[0], s.player, s.deadline);

const save = t => transaction(async q => {
	await q.exec('UPDATE tournaments SET state = $2, deadline = $3, packs = $4 WHERE id = $1', t.id, t.state, new Date(t.deadline).toISOString(),
		JSON.stringify(t.seats.map(s => ({ queue: s.queue, deadline: s.deadline }))));
	for (const s of t.seats) await q.exec('UPDATE tournament_players SET cards = $3 WHERE tournament = $1 AND player = $2', t.id, s.player, JSON.stringify(s.cards.map(c => ({ t: c, j: false }))));
});

async function choose(t, s, type) {
	const p = s.queue[0];
	if (t.state !== 'draft' || !p?.includes(type)) return;
	const next = t.seats[(t.seats.indexOf(s) + 1) % t.seats.length];
	const free = !next.queue.length;
	s.queue.shift();
	s.cards.push(type);
	const rest = p.filter(c => c !== type);
	if (rest.length) next.queue.push(rest);
	startTimer(s);
	if (free) startTimer(next);
	if (t.seats.every(x => x.cards.length === CARDS)) return endDraft(t);
	await save(t);
	for (const x of t.seats) {
		const l = [DraftMsg.MSG_PASS(s.player, next.player, rest.length)];
		if (x === s) l.unshift(DraftMsg.MSG_PICK(type, s.player));
		if (x.queue.length && (x === s || x === next && free)) l.push(pack(x));
		send(x, DraftMsg.MSG_MULTI(l));
	}
}

async function endDraft(t) {
	t.state = 'play';
	t.deadline = clock.now() + settings.minutes * 60000;
	await save(t);
	await transaction(async q => {
		for (const s of t.seats) await addCards(q, s.player, s.cards);
	});
	live.delete(t.id);
	for (const s of t.seats) send(s, DraftMsg.MSG_END_DRAFT);
}

async function cancel(t) {
	await transaction(async q => {
		await q.exec('UPDATE tournaments SET state = \'cancelled\' WHERE id = $1', t.id);
		// Rendre ce qui a été payé, même si le prix a changé depuis
		for (const s of t.seats) {
			const paid = -await q.val('SELECT n FROM wallet_history WHERE player = $1 AND label = $2 ORDER BY id DESC LIMIT 1', s.player, ENTRY_LABEL);
			if (paid) await addTokens(q, s.player, paid, 'Tournoi annulé : remboursement');
		}
	});
	live.delete(t.id);
	for (const s of t.seats) send(s, DraftMsg.MSG_ABORTED);
}

const closeTournament = id => transaction(async q => {
	if (!await q.exec('UPDATE tournaments SET state = \'done\' WHERE id = $1 AND state = \'play\'', id)) return;
	const l = await q.all('SELECT player, score FROM tournament_players WHERE tournament = $1 ORDER BY score DESC, place', id);
	for (const [i, s] of l.entries()) {
		await q.exec('UPDATE tournament_players SET rank = $3 WHERE tournament = $1 AND player = $2', id, s.player, i + 1);
		if (s.score > 0 && prizes()[i]) await addTokens(q, s.player, prizes()[i], `Tournoi : ${['1re', '2e', '3e'][i]} place`);
		if (s.score > 0 && i === 0) await q.exec('UPDATE players SET tournaments = tournaments + 1 WHERE id = $1', s.player);
	}
});

export const tick = () => alone(async () => {
	const t0 = clock.now();
	for (const t of [...live.values()]) {
		if (t.state === 'signup' && t.deadline <= t0) await cancel(t);
		else if (t.state === 'draft') for (const s of t.seats) if (live.has(t.id) && s.deadline && s.deadline <= t0) await choose(t, s, pickRandom(s.queue[0]));
	}
	for (const { id } of await db.all('SELECT id FROM tournaments WHERE state = \'play\' AND deadline <= $1', new Date(t0).toISOString())) await closeTournament(id);
});

export const resume = () => alone(async () => {
	live.clear();
	for (const l of await db.all('SELECT * FROM tournaments WHERE state IN (\'signup\', \'draft\') ORDER BY id')) {
		const t = { id: l.id, state: l.state, deadline: +new Date(l.deadline), seats: [] };
		for (const s of await db.all('SELECT * FROM tournament_players WHERE tournament = $1 ORDER BY place', l.id)) {
			const x = seat(s.player, await profile(db, s.player), s.cards.map(c => c.t));
			Object.assign(x, l.packs?.[s.place]);
			t.seats.push(x);
		}
		t.places = t.state === 'draft' ? t.seats.length : Math.max(settings.places, t.seats.length + 1);
		live.set(t.id, t);
	}
});

export async function startTournament(player, { _cards, _v }) {
	checkVersion(_v);
	const e = checkHand(_cards, 1);
	if (e) return { _id: e };
	return transaction(async q => {
		const t = await current(q, player);
		if (t?.state !== 'play' || new Date(t.deadline) <= clock.now()) return { _id: -4 };
		const { cards } = await q.one('SELECT cards FROM tournament_players WHERE tournament = $1 AND player = $2 FOR UPDATE', t.id, player);
		for (const type of _cards) {
			const c = cards.find(x => x.t === type && !x.j);
			if (!c) return { _id: -3 };
			c.j = true;
		}
		await q.exec('UPDATE tournament_players SET cards = $3 WHERE tournament = $1 AND player = $2', t.id, player, JSON.stringify(cards));
		return openGame(q, player, _cards, t.id);
	});
}

// Liaisons WebSocket ouvertes par joueur : quelques onglets, pas plus
const SOCKETS_MAX = 5, MESSAGES_MAX = 60;       // messages par tranche de 10 secondes
const opened = new Map();
export function disconnect(player) {
	for (const ws of opened.get(player) || []) ws.close(1008);
}

export function welcome(ws, player) {
	const own = opened.get(player) || new Set();
	if (own.size >= SOCKETS_MAX) return ws.close(1008);
	opened.set(player, own.add(ws));
	ws.on('close', () => {
		own.delete(ws);
		if (!own.size) opened.delete(player);
	});
	let received = 0, slice = 0;
	const say = m => ws.readyState === 1 && ws.send(JSON.stringify(m));
	ws.on('message', async raw => {
		const t = Math.floor(Date.now() / 10000);
		if (t !== slice) [slice, received] = [t, 0];
		if (++received > MESSAGES_MAX) return ws.close(1008);
		try {
			const c = JSON.parse(raw);
			if (c.i === DraftCmd.CMD_PING.i) return say(DraftMsg.MSG_PINGED(c.id));
			if (c.i === DraftCmd.CMD_SUBSCRIBE.i) return say(await subscribe(player));
			if (c.i === DraftCmd.CMD_HELLO.i) return alone(() => {
				const [t, s] = seatOf(player) || [];
				if (!t) return say(DraftMsg.MSG_END_DRAFT);
				if (!s.links.has(ws)) ws.on('close', () => s.links.delete(ws));
				s.links.add(ws);
				const l = [DraftMsg.MSG_INIT(s.cards, players(t))];
				if (s.queue.length) l.push(pack(s));
				say(DraftMsg.MSG_MULTI(l));
			});
			if (c.i === DraftCmd.CMD_CHOOSE.i) return await alone(() => {
				const [t, s] = seatOf(player) || [];
				return t && choose(t, s, c.t);
			});
			throw new HttpError('commande inconnue');
		} catch (e) {
			if (!(e instanceof HttpError || e instanceof SyntaxError)) console.error('Snake : tournoi :', e);
			ws.close(1008);
		}
	});
	ws.on('error', () => { });
}
