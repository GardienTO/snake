import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { db, launchServer } from './helpers.mjs';

let s, chief, a, b;
const read = async (j, view) => (await fetch(`${s.url}api/admin/${view}`, { headers: { cookie: j.cookie } })).json();
const act = (name, d, j = chief) => j.post('api/admin/' + name, d);
const ask = (j, action, d) => act('player', { id: j.id, action, ...d });
const status = async (path, j) => (await fetch(s.url + path, { headers: { cookie: j?.cookie ?? '' }, redirect: 'manual' })).status;
const profile = id => db.one('SELECT * FROM players WHERE id = $1', id);

before(async () => {
	s = await launchServer();
	[chief, a, b] = [await s.player('chef'), await s.player('alice'), await s.player('bob')];
	await db.exec('UPDATE players SET admin = TRUE WHERE id = $1', chief.id);
});
after(() => s.close());

test('l\'administration est fermée aux autres joueurs', async () => {
	for (const v of ['dashboard', 'players', 'player?id=1', 'games', 'moderation', 'comments', 'log', 'settings']) {
		assert.equal(await status('api/admin/' + v, a), 403, v);
		assert.equal(await status('api/admin/' + v), 403, v);
		assert.equal(await status('api/admin/' + v, chief), 200, v);
	}
	for (const x of ['player', 'gift', 'score', 'message', 'comment', 'settings']) assert.match((await act(x, { id: a.id, action: 'admin', yes: true }, a)).error, /Réservé/, x);
	assert.equal(await status('admin', a), 404);
	assert.equal((await profile(a.id)).admin, false);
});

test('tableau de bord, liste et fiche', async () => {
	const d = await read(chief, 'dashboard');
	assert.equal(d.players, 3);
	assert.ok(d.online >= 2);
	assert.equal(d.charts.signups.length, 30);
	assert.equal(d.charts.signups.at(-1)[1], 3);
	assert.deepEqual((await read(chief, 'players?q=ALI')).players.map(j => j.pseudo), ['alice']);
	assert.deepEqual((await read(chief, 'players?q=%25')).players, []);
	for (const f of ['ligne', 'actifs', 'inactifs', 'muets', 'bannis', 'admins']) assert.ok(Array.isArray((await read(chief, 'players?sort=record&filter=' + f)).players), f);
	const f = await read(chief, 'player?id=' + a.id);
	assert.equal(f.pseudo, 'alice');
	assert.match(f.etwin, /\/users\/[0-9a-f-]{36}$/);
	assert.match((await read(chief, 'player?id=999')).error, /existe pas/);
});

test('jetons, cartes et pseudo', async () => {
	await ask(a, 'tokens', { n: 250 });
	assert.equal((await profile(a.id)).tokens, 550);
	await ask(a, 'tokens', { n: -100000 });
	assert.equal((await profile(a.id)).tokens, 0, 'jamais négatif');
	assert.match((await ask(a, 'tokens', { n: 1.5 })).error, /nombre/);
	const cards = () => db.val('SELECT n FROM cards WHERE player = $1 AND type = 5', a.id);
	const before = await cards() ?? 0;
	await ask(a, 'card', { type: 5, n: 2 });
	assert.equal(await cards(), before + 2);
	await ask(a, 'card', { type: 5, n: -50 });
	assert.equal(await cards(), 0);
	assert.match((await ask(a, 'card', { type: 999, n: 1 })).error, /inconnue/);
	assert.match((await ask(a, 'pseudo', { pseudo: 'BOB' })).error, /déjà pris/);
	await ask(a, 'pseudo', { pseudo: 'Alice2' });
	assert.equal((await profile(a.id)).pseudo, 'Alice2');
});

test('muet, banni, rôle', async () => {
	await ask(b, 'mute', { hours: 24 });
	assert.match((await b.post('api/forum/thread', { title: 'x', text: 'y' })).error, /retiré la parole/);
	await ask(b, 'mute', { hours: 0 });
	const { id } = await b.post('api/forum/thread', { title: 'x', text: 'y' });
	assert.ok(id > 0);
	const { messages } = await read(chief, 'moderation');
	assert.equal(messages[0].pseudo, 'bob');
	assert.deepEqual(await act('message', { id: messages[0].id }), { ok: true });
	assert.equal(await db.val('SELECT COUNT(*)::int FROM forum_threads'), 0);

	assert.match((await ask(chief, 'ban', { yes: true })).error, /propre compte/);
	assert.match((await ask(chief, 'admin', { yes: false })).error, /propre rôle/);
	await ask(b, 'admin', { yes: true });
	assert.equal(await status('api/admin/dashboard', b), 200);
	assert.match((await ask(b, 'ban', { yes: true })).error, /administrateur/);
	await ask(b, 'admin', { yes: false });
	assert.equal(await status('api/admin/dashboard', b), 403);
	await ask(b, 'ban', { yes: true });
	assert.equal(await status('arene', b), 302, 'déconnecté');
	assert.equal((await (await s.begin()).comeBack({ code: 'bob' })).status, 403);
	assert.equal((await read(chief, 'players?filter=banned')).total, 1);
});

test('cadeau pour tous, sauf les bannis', async () => {
	const before = (await profile(a.id)).tokens, bob = (await profile(b.id)).tokens;
	assert.deepEqual(await act('gift', { tokens: 40 }), { concerned: 2 });
	assert.equal((await profile(a.id)).tokens, before, 'rien sans confirmation');
	await act('gift', { tokens: 40, type: 7, n: 1, days: 7, yes: true });
	assert.equal((await profile(a.id)).tokens, before + 40);
	assert.equal((await profile(b.id)).tokens, bob);
	assert.ok(await db.val('SELECT n FROM cards WHERE player = $1 AND type = 7', a.id) >= 1);
	assert.match((await act('gift', { yes: true })).error, /Choisissez/);
});

test('un score annulé quitte les classements', async () => {
	const id = await db.val('INSERT INTO games (player, seed, hand, state, score, ended_at) VALUES ($1, 1, \'[5]\', \'done\', 12345, now()) RETURNING id', a.id);
	assert.equal((await read(chief, 'games?filter=records')).games[0].score, 12345);
	assert.deepEqual(await act('score', { id }), { ok: true });
	assert.equal((await read(chief, 'player?id=' + a.id)).record, 0);
	assert.match((await act('score', { id })).error, /classements/);
});

test('réglages, annonce et fermeture', async () => {
	assert.match((await act('settings', { open: 21, close: 20 })).error, /ouvrir avant/);
	assert.match((await act('settings', { bonus: null })).error, /Nombre attendu/);
	await act('settings', { bonus: 77, card: 33, announce: 'Fête <b>ce soir</b>' });
	assert.equal((await a.page('jetons')).bonus, 77);
	assert.equal((await a.page('cartes'))._priceCard, 33);
	const before = (await profile(a.id)).tokens;
	await a.post('api/bonus');
	await a.post('buyCard', { _type: 0 });
	assert.ok([before + 77, before + 44].includes((await profile(a.id)).tokens));
	const h = await (await fetch(s.url + 'aide')).text();
	assert.match(h, /class="announce">Fête &#60;b&#62;ce soir/);
	await act('settings', { closed: true, reason: 'Travaux' });
	assert.equal(await status('arene', a), 503);
	assert.equal(await status('api/page/arene', a), 503);
	assert.match((await a.post('api/bonus')).error, /Travaux/);
	assert.match((await a.post('arene/end', { _id: 999, _score: 0, _record: '' })).error, /inconnue/, 'une partie peut se terminer');
	assert.equal(await status('arene', chief), 200);
	assert.equal(await status('', a), 200);
	await act('settings', { closed: false });
	assert.equal(await status('arene', a), 200);
});

test('suppression d\'un compte et journal', async () => {
	assert.match((await ask(a, 'delete', { pseudo: 'autre' })).error, /ne correspond pas/);
	await ask(a, 'delete', { pseudo: 'Alice2' });
	assert.equal(await profile(a.id), null);
	const { rows } = await read(chief, 'log');
	assert.equal(rows[0].action, 'a supprimé le compte');
	assert.equal(rows[0].target_name, 'Alice2');
	assert.ok(rows.every(l => l.admin === 'chef'));
});

test('réglages du tournoi, des chances et du forum', async () => {
	const { clock, instant, day } = await import('../server/core/time.mjs');
	const { subscribe, tick } = await import('../server/game/tournament.mjs');
	const { drawCard, CARDS } = await import('../server/game/cards.mjs');
	assert.match((await act('settings', { uncommon: 60, rare: 50 })).error, /100 %/);
	assert.match((await act('settings', { places: 7 })).error, /joueurs par tournoi.*de 2 à 6/);
	await act('settings', { signup: 20, places: 2, prize1: 40, uncommon: 0, rare: 100, wait: 0 });
	for (let i = 0; i < 50; i++) assert.equal(CARDS[drawCard()].freq, 'R');
	assert.match(await (await fetch(s.url + 'api/page/aide')).text(), /"rare":100,.*"signup":20,"places":2,"prize1":40.*"common":0/);
	const [x, y, z] = [await s.player('duel1'), await s.player('duel2'), await s.player('duel3')];
	for (const text of ['un', 'deux']) assert.equal((await x.post('api/forum/thread', { title: 'Vite', text })).error, undefined);
	const before = (await profile(x.id)).tokens;
	clock.now = () => instant(day(Date.now()), 19);
	try {
		assert.deepEqual((await x.page('tournoi'))._rules, { hours: [18, 20], signup: 20, places: 2, prizes: [40, 100, 50] });
		await subscribe(x.id);
		await subscribe(y.id);
		assert.equal((await profile(x.id)).tokens, before - 20);
		assert.equal((await db.one('SELECT state FROM tournaments ORDER BY id DESC LIMIT 1')).state, 'draft', 'complet à deux');
		// Le prix change pendant l'attente : chacun retrouve ce qu'il a payé
		await subscribe(z.id);
		await act('settings', { signup: 90 });
		clock.now = () => instant(day(Date.now()), 20);
		await tick();
		assert.equal((await profile(z.id)).tokens, before);
	} finally {
		clock.now = () => Date.now();
	}
});
