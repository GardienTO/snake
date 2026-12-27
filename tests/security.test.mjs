import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import WebSocket from 'ws';
import { bot, db, launchServer } from './helpers.mjs';
import { CardType } from '../src/js/common/CardType.js';
import { Data } from '../src/js/common/Data.js';
import { Recording } from '../src/js/common/recording.js';
import { ControlType, ScoreSection } from '../src/js/common/Protocol.js';

const { inspect, clues, tooFast } = await import('../server/game/anticheat.mjs');
const { CARDS } = await import('../server/game/cards.mjs');
const { limitAddress, network } = await import('../server/core/limits.mjs');
const { settings } = await import('../server/game/settings.mjs');
const { subscribe } = await import('../server/game/tournament.mjs');
const { transaction } = await import('../server/core/db.mjs');
const { clock } = await import('../server/core/time.mjs');
const { Live } = await import('../src/js/arene/Live.js');

let s;
before(async () => s = await launchServer());
after(() => s.close());

const send = (path, body, j, headers = {}) => fetch(s.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Snake': '1', cookie: j?.cookie ?? '', ...headers }, body });
const rec = (...c) => Recording.write(c.flat());
const start = Array(11).fill(0);

test('l\'enregistrement doit être celui d\'un vrai jeu', () => {
	const hand = [CardType.SCISSOR, CardType.MAGNET];
	assert.equal(inspect(rec(start, 3, 4, 1, 2), hand).frames, 13);
	for (const [name, r] of Object.entries({
		'carte trop tôt': rec(0, 4), 'carte sans touche': rec(start, 5), 'carte hors de la main': rec(start, 6), 'carte répétée': rec(start, 4, 4),
		'deux accélérations': rec(0, 3, 3), 'accélération après une carte': rec(start, 4, 3), 'pas de direction': rec(4), empty: rec([]), illisible: 'AAAA', 'pas du base64': '***',
	})) assert.ok(inspect(r, hand).reason, name);
	assert.ok(tooFast(4000, 50000));
	assert.ok(!tooFast(4000, 100000));
});

// Suivi d'une partie : l'heure d'arrivée, en secondes, de chaque envoi de 400 images
const followed = (...times) => ({ start: 0, marks: times.map((t, i) => ({ frames: 400 * (i + 1), at: t * 1000 })) });
const regular = (n, step = 10, first = 13) => Array.from({ length: n }, (_, i) => first + i * step);

test('les indices ne visent que les parties douteuses', () => {
	const x = { frames: 4000, turns: 100, brief: 5 }, { CT_STANDARD, CT_MOUSE } = ControlType;
	const of = (...times) => clues(x, CT_STANDARD, followed(...times));
	assert.equal(of(...regular(10)), null);
	assert.equal(of(...regular(5), ...regular(5, 10, 663)), null, 'une longue pause est permise');
	assert.equal(of(13, 23, 41, 43, 53, 63, 73, 83, 93, 103), null, 'un envoi en retard aussi');
	assert.match(of(...regular(10, 15)), /ralenti/);
	assert.match(of(...regular(10, 10, 200)), /attente/);
	assert.match(of(...regular(5), 653, ...regular(4, 1, 655)), /rattrapées/);
	assert.match(of(), /mal suivie/);
	assert.match(of(13, 23), /mal suivie/);
	assert.equal(clues(x, CT_STANDARD), null, 'serveur redémarré pendant la partie');
	assert.match(clues({ ...x, brief: 90 }, CT_STANDARD), /virages/);
	assert.equal(clues({ ...x, brief: 90 }, CT_MOUSE), null, 'la souris corrige à chaque image');
});

test('partie suivie en direct', async () => {
	const a = await s.player('suivi'), b = await s.player('voisin'), hand = [CardType.WINDMILL_BIG, CARDS.findIndex(c => c.mojo === 2)];
	// L'horloge de la base peut être en avance sur celle du serveur
	const { now } = clock, START = -3600000;
	let late = START;
	clock.now = () => now() + late;
	const play = async (change = c => c, wait = true) => {
		for (const t of hand) await db.exec('INSERT INTO cards (player, type, n) VALUES ($1, $2, 1) ON CONFLICT (player, type) DO UPDATE SET n = cards.n + 1', a.id, t);
		late = START;
		const p = await a.post('arene/start', { _cards: hand, _v: Data.GAME_VERSION }), r = await bot(p._gid, hand), all = Recording.read(r.rec), half = all.length >> 1;
		const live = (from, to, j = a) => j.post('arene/live', { _id: p._id, _from: from, _part: Recording.write(change(all.slice(from, to))) });
		assert.deepEqual(await live(0, half, b), { _n: null }, 'la partie d\'un autre');
		if (!wait) assert.deepEqual(await live(0, all.length), { _n: null });
		else {
			late += half * 25 + 3000;
			assert.deepEqual(await live(0, half), { _n: half });
			late += half * 25 + 3000;
			assert.deepEqual(await live(half + 5, all.length), { _n: half }, 'un trou');
			assert.deepEqual(await live(half - 10, all.length), { _n: all.length }, 'déjà reçu en partie');
			assert.ok((await a.post('arene/live', { _id: p._id, _from: 0, _part: '***' })).error);
		}
		late += 60000;
		const response = await a.post('arene/end', { _id: p._id, _score: r.report.score, _record: r.rec, _control: 0 });
		assert.deepEqual(await live(0, half), { _n: null }, 'partie finie');
		return [response._err, await db.val('SELECT note FROM games WHERE id = $1', p._id)];
	};
	try {
		assert.deepEqual(await play(), [0, null]);
		assert.deepEqual(await play(c => c.map((o, i) => i === 5 ? 1 - Math.min(o, 1) : o)), [-2, 'commandes changées après coup']);
		assert.deepEqual(await play(undefined, false), [-2, 'envoyée plus vite que le temps réel']);
	} finally {
		clock.now = now;
		await db.exec('DELETE FROM games');
	}
});

test('le jeu reprend un envoi raté, et s\'arrête si la partie n\'est pas suivie', async () => {
	const { fetch } = globalThis, sent = [], replies = [new Error('coupure'), { _n: 800 }, { _n: null }];
	globalThis.fetch = async (url, { body }) => {
		const d = JSON.parse(body), r = replies.shift();
		sent.push([d._from, Recording.read(d._part).length]);
		if (r instanceof Error) throw r;
		return { ok: true, json: async () => r };
	};
	try {
		const game = { id: 7, rgtimer: 0, recordIndex: 0, record: Array(2000).fill(0) }, live = new Live(game);
		while (game.rgtimer < 2000) {
			game.recordIndex = ++game.rgtimer;
			await live.update();
		}
	} finally {
		globalThis.fetch = fetch;
	}
	assert.deepEqual(sent, [[0, 400], [0, 800], [800, 400]]);
});

test('partie signalée, validée, puis joueur banni hors du classement', async () => {
	const a = await s.player('douteux'), chief = await s.player('chef');
	await db.exec('UPDATE players SET admin = TRUE WHERE id = $1', chief.id);
	const hand = [CardType.WINDMILL_BIG, CARDS.findIndex(c => c.mojo === 2)];
	for (const t of hand) await db.exec('INSERT INTO cards (player, type, n) VALUES ($1, $2, 1) ON CONFLICT (player, type) DO UPDATE SET n = cards.n + 1', a.id, t);
	const p = await a.post('arene/start', { _cards: hand, _v: Data.GAME_VERSION }), r = await bot(p._gid, hand);
	await db.exec('UPDATE games SET started_at = started_at - interval \'1 hour\' WHERE id = $1', p._id);
	assert.equal((await a.post('arene/end', { _id: p._id, _score: r.report.score, _record: r.rec, _control: 0 }))._err, 0);
	await db.exec('UPDATE games SET note = \'jeu au ralenti\' WHERE id = $1', p._id);
	const read = async () => (await (await fetch(s.url + 'api/admin/games?filter=check', { headers: { cookie: chief.cookie } })).json()).games;
	const [d] = await read();
	assert.equal(d.note, 'jeu au ralenti');
	assert.deepEqual(await chief.post('api/admin/approve', { id: d.id }), { ok: true });
	assert.deepEqual(await read(), []);
	const names = async () => (await chief.post('selScore', { _s: ScoreSection.SS_TOP }))._list.map(l => l._name);
	assert.deepEqual(await names(), ['douteux']);
	const ws = new WebSocket(s.url.replace('http', 'ws') + 'ws', { headers: { cookie: a.cookie, origin: s.url.slice(0, -1) } });
	await new Promise(ok => ws.on('open', ok));
	const closed = new Promise(ok => ws.on('close', ok));
	await chief.post('api/admin/player', { id: a.id, action: 'ban', yes: true });
	assert.equal(await closed, 1008);
	assert.deepEqual(await names(), []);
});

test('page plus vieille que le jeu', async () => {
	const a = await s.player('retard');
	for (const _v of [undefined, 1, '2']) assert.match((await a.post('arene/start', { _cards: [CardType.SALT], _v })).error, /rechargez la page/);
	assert.match((await a.post('tournoi/start', { _cards: [CardType.SALT] })).error, /rechargez la page/);
});

test('un nouveau record du site est à vérifier', async () => {
	const a = await s.player('champion'), hand = [CardType.WINDMILL_BIG, CARDS.findIndex(c => c.mojo === 2)];
	const play = async () => {
		for (const t of hand) await db.exec('INSERT INTO cards (player, type, n) VALUES ($1, $2, 1) ON CONFLICT (player, type) DO UPDATE SET n = cards.n + 1', a.id, t);
		const p = await a.post('arene/start', { _cards: hand, _v: Data.GAME_VERSION }), r = await bot(p._gid, hand);
		await db.exec('UPDATE games SET started_at = started_at - interval \'1 hour\' WHERE id = $1', p._id);
		assert.equal((await a.post('arene/end', { _id: p._id, _score: r.report.score, _record: r.rec }))._err, 0);
		return await db.val('SELECT note FROM games WHERE id = $1', p._id) ?? '';
	};
	const others = (n, score) => db.exec('INSERT INTO games (player, state, score, hand, seed, ended_at) SELECT $1, \'done\', $2, \'[]\', 1, now() FROM generate_series(1, $3)', a.id, score, n);
	try {
		await db.exec('DELETE FROM games');
		await others(50, 1);
		assert.doesNotMatch(await play(), /record/, 'trop peu de parties');
		await db.exec('DELETE FROM games');
		await others(100, -1);
		assert.match(await play(), /nouveau record du site/);
		await others(1, 1e8);
		assert.doesNotMatch(await play(), /record/);
	} finally {
		await db.exec('DELETE FROM games');
	}
});

test('demandes anormales', async () => {
	const a = await s.player('curieux');
	const big = JSON.stringify({ text: 'x'.repeat(200000) });
	assert.equal((await send('api/forum/thread', big, a)).status, 413);
	assert.equal((await send('arene/end', big)).status, 413, 'sans compte');
	assert.equal((await send('api/forum/thread', '{}', a, { 'X-Snake': '' })).status, 403);
	for (const type of ['constructor', '__proto__', null, {}, 99, '1', [2]]) assert.equal((await send('buyCard', JSON.stringify({ _type: type }), a)).status, 400, String(type));
	for (const c of ['arene/start', 'arene/live', 'arene/end', 'tournoi/start', 'buyCard', 'sellCard', 'selScore', 'api/avatar', 'api/friend']) assert.ok((await send(c, 'null', a)).status < 500, c);
	assert.equal((await send('arene/end', '{"_id":99999999999}', a)).status, 400);
	const r = await fetch(s.url);
	for (const h of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'cross-origin-opener-policy']) assert.ok(r.headers.get(h), h);
});

test('trop de demandes', async () => {
	const a = await s.player('presse');
	const l = [];
	for (let i = 0; i < 40; i++) l.push((await send('arene/start', '{"_cards":[]}', a)).status);
	assert.ok(l.includes(429));
	assert.equal((await fetch(s.url + 'api/page/arene', { headers: { cookie: a.cookie } })).status, 200, 'le reste du site marche encore');
	const enter = async ip => (await fetch(s.url + 'auth/etwin', { headers: { 'X-Forwarded-For': ip }, redirect: 'manual' })).status;
	for (let i = 0; i < 60; i++) await enter('8.8.8.8');
	assert.equal(await enter('8.8.8.8'), 429);
	assert.equal(await enter('8.8.4.4'), 302, 'un autre visiteur entre toujours');
});

test('une adresse ne peut pas noyer le serveur', () => {
	assert.equal(network('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2');
	assert.equal(network('2001:db8::6'), '2001:db8:0:0');
	assert.equal(network('::1'), ':0:0:0');
	for (const ip of ['1.2.3.4', '::ffff:1.2.3.4', undefined]) assert.equal(network(ip), ip);
	for (let i = 0; i < 3000; i++) limitAddress({ ip: '2001:db8:1:2::' + i.toString(16) });
	assert.throws(() => limitAddress({ ip: '2001:db8:1:2::ffff' }), { status: 429 });
	limitAddress({ ip: '2001:db8:1:3::1' });
});

test('site fermé : pas d\'inscription au tournoi', async () => {
	const a = await s.player('tardif'), before = { ...settings };
	Object.assign(settings, { closed: true, open: 0, close: 24 });
	try {
		assert.equal((await subscribe(a.id)).full, true);
		assert.equal(await db.val('SELECT COUNT(*)::int FROM tournament_players WHERE player = $1', a.id), 0);
	} finally {
		Object.assign(settings, before);
	}
});

test('deux demandes qui se bloquent : la perdante recommence', async () => {
	let n = 0;
	const attempt = max => transaction(async () => {
		if (n++ < max) throw Object.assign(new Error('blocage'), { code: '40P01' });
		return n;
	});
	assert.equal(await attempt(2), 3);
	n = 0;
	await assert.rejects(attempt(9), { code: '40P01' });
	assert.equal(n, 3);
});
