import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import WebSocket from 'ws';
import { bot, db, fake, launchServer, linkTwinoid, migrate } from './helpers.mjs';
import { CardType } from '../src/js/common/CardType.js';
import { Data } from '../src/js/common/Data.js';
import { nextFrame } from '../src/js/flash/index.js';
import { BazarRequest, DraftCmd, DraftMsg, DraftStep, ScoreSection, ShopRequestType } from '../src/js/common/Protocol.js';

const { headless, launch, loadImages } = await import('../server/game/engine.mjs');
const { clock, instant, day } = await import('../server/core/time.mjs');
const { runLottery } = await import('../server/game/lottery.mjs');
const { tick } = await import('../server/game/tournament.mjs');
const { CARDS, drawCard, drawDailyCard, drawPack } = await import('../server/game/cards.mjs');

let s;
before(async () => {
	loadImages();
	headless();
	s = await launchServer();
});
after(() => s.close());

const tokens = j => db.val('SELECT tokens FROM players WHERE id = $1', j.id);
const give = (j, ...types) => Promise.all(types.map(t => db.exec('INSERT INTO cards (player, type, n) VALUES ($1, $2, 1) ON CONFLICT (player, type) DO UPDATE SET n = cards.n + 1', j.id, t)));
const makeOlder = id => db.exec('UPDATE games SET started_at = $2 WHERE id = $1', id, new Date(clock.now() - 3600000).toISOString());

async function jouer(j, hand, base = 'arene') {
	const p = await j.post(base + '/start', { _cards: hand, _v: Data.GAME_VERSION });
	assert.ok(p._id > 0, 'partie refusée : ' + p._id);
	const r = await bot(p._gid, p._cards);
	await makeOlder(p._id);
	return { p, r, ended_at: await j.post(base + '/end', { _id: p._id, _score: r.report.score, _record: r.rec }) };
}

// L'écran des résultats, avec la vraie réponse du serveur
function showResults(response, { score, fruits, bonus }) {
	const g = launch({ seed: 1, hand: [3, 8] });
	Object.assign(g.gameLog, { score, fruits, bonus: bonus.slice() });
	g.debriefing(response);
	for (let i = 0; i < 2000 && !g.debrief.butReplay; i++) nextFrame();
	assert.equal(!!g.debrief.butReplay, response._err === 0, 'bouton Rejouer');
}

test('un nouveau joueur a ses cartes de départ et peut jouer', async () => {
	const a = await s.player('alice');
	const page = await a.page('arene');
	assert.equal(page._cards.length, 8);
	const hand = [CardType.MAGNET, CardType.POTION_BLUE, CardType.SCISSOR, CardType.HOURGLASS, CardType.SALT, CardType.WINDMILL_SMALL, CardType.CRYSTAL_BALL];
	const six = [];
	const find = (i, m) => m === 6 || i < hand.length && six.length < 6 && ((six.push(hand[i]), find(i + 1, m + CARDS[hand[i]].mojo)) || (six.pop(), find(i + 1, m)));
	assert.ok(find(0, 0), 'pas de main de 6 mojo au départ');
	const { r, ended_at: end } = await jouer(a, six);
	assert.equal(end._err, 0);
	const eaten = {};
	for (const f of r.report.fruits) eaten[f] = (eaten[f] || 0) + 1;
	assert.deepEqual(end._progression.map(x => x._id), Object.keys(eaten).filter(f => eaten[f] >= 3).map(Number));
	showResults({ ...end, _progression: [...end._progression, { _id: 0, _lvl: 1 }] }, r.report);
	for (const _err of [-1, -2]) showResults({ _progression: [], _err }, r.report);
	assert.equal((await a.post('arene/start', { _cards: six, _v: Data.GAME_VERSION }))._id, -3, 'cartes déjà jouées aujourd\'hui');
	assert.equal((await a.post('arene/start', { _cards: [CardType.SALT], _v: Data.GAME_VERSION }))._id, -2);
	const fruits = (await a.page('fruits'))._list;
	assert.equal(fruits.reduce((x, y) => x + y), r.report.fruits.length);
	const { _list } = await a.post('selScore', { _s: ScoreSection.SS_GROUP('x') });
	assert.equal(_list[0]._score[0]._score, r.report.score);
	for (const x of [ScoreSection.SS_TOP, ScoreSection.SS_FRIENDS, ScoreSection.SS_ARCHIVE, ScoreSection.SS_RAINBOW, ScoreSection.SS_DRAFT(1, 0)]) assert.ok(Array.isArray((await a.post('selScore', { _s: x }))._list));
	const rep = await (await fetch(`${s.url}api/page/replay?id=${_list[0]._score[0]._replayId}`)).json();
	assert.equal(rep.data._score, r.report.score);
});

test('la partie d\'essai ne compte pas', async () => {
	const a = await s.player('training');
	const p = await a.post('arene/start', { _cards: [CardType.TRAINING], _v: Data.GAME_VERSION });
	assert.deepEqual(await a.post('arene/end', { _id: p._id, _score: 99999, _record: '' }), { _progression: [], _err: 0 });
	assert.deepEqual((await a.post('selScore', { _s: ScoreSection.SS_ARCHIVE }))._list, []);
	assert.ok((await a.page('arene'))._cards.find(c => c._type === CardType.TRAINING)._available, 'toujours utilisable');
	assert.ok((await a.post('arene/start', { _cards: [CardType.TRAINING], _v: Data.GAME_VERSION }))._id > 0);
	assert.equal((await a.post('arene/start', { _cards: [CardType.TRAINING, CardType.SALT], _v: Data.GAME_VERSION }))._id, -2, 'Essai se joue seule');
	assert.deepEqual((await a.page('fruits'))._list.filter(Boolean), []);
	await db.exec('DELETE FROM cards WHERE player = $1', a.id);
	assert.equal((await a.post('arene/start', { _cards: [CardType.TRAINING], _v: Data.GAME_VERSION }))._id, -3);
});

test('une récompense gagnée est annoncée une fois', async () => {
	const a = await s.player('collectionneur');
	await a.page('arene');
	const missing = Object.values(CardType).slice(0, -1);
	await give(a, ...missing);
	await db.exec('UPDATE players SET tokens = 100000 WHERE id = $1', a.id);
	assert.ok(!('_rewards' in await a.post('buyCard', { _type: ShopRequestType.CRT_TICKET })), 'il manque une carte');
	await give(a, ...Object.values(CardType));
	const buy = () => a.post('buyCard', { _type: ShopRequestType.CRT_SINGLE });
	assert.deepEqual((await buy())._rewards, ['Cartophile']);
	assert.ok(!('_rewards' in await buy()));
	await db.exec('DELETE FROM cards WHERE player = $1 AND type = 0', a.id);
	await a.page('arene');
	await give(a, 0);
	assert.ok(!('_rewards' in await a.post('buyCard', { _type: ShopRequestType.CRT_TICKET })), 'perdue puis regagnée : déjà annoncée');
});

test('un score inventé ou une partie trop rapide sont refusés', async () => {
	const a = await s.player('triche');
	const hand = [CardType.WINDMILL_BIG, CARDS.findIndex(c => c.mojo === 2)];
	await give(a, ...hand, ...hand);
	for (const [extra, previous] of [[1000, true], [0, false]]) {
		const p = await a.post('arene/start', { _cards: hand, _v: Data.GAME_VERSION });
		const r = await bot(p._gid, p._cards);
		if (previous) await makeOlder(p._id);
		const end = await a.post('arene/end', { _id: p._id, _score: r.report.score + extra, _record: r.rec });
		assert.equal(end._err, -2);
		assert.deepEqual(await a.post('arene/end', { _id: p._id, _score: r.report.score, _record: r.rec }), end, 'verdict définitif');
	}
	const b = await s.player('voisin');
	assert.match((await b.post('arene/end', { _id: 1, _score: 0, _record: '' })).error, /inconnue/);
});

test('boutique : cartes, paquet, ticket et porte-monnaie vide', async () => {
	const a = await s.player('acheteur');
	await db.exec('UPDATE players SET tokens = 520 WHERE id = $1', a.id);
	const { _a } = await a.post('buyCard', { _type: ShopRequestType.CRT_PACK });
	assert.equal(new Set(_a).size, 10);
	assert.deepEqual(['C', 'U', 'R'].map(f => _a.filter(t => CARDS[t].freq === f).length), [6, 3, 1]);
	assert.equal((await a.post('buyCard', { _type: ShopRequestType.CRT_SINGLE }))._a.length, 1);
	assert.deepEqual((await a.post('buyCard', { _type: ShopRequestType.CRT_TICKET }))._a, []);
	assert.equal((await a.post('buyCard', { _type: ShopRequestType.CRT_TICKET }))._a, null);
	const c = await a.page('cartes');
	assert.equal(c._tickets, 1);
	assert.equal(c._cards.reduce((n, x) => n + x._num, 0), 19);
	assert.match((await a.post('buyCard', { _type: 9 })).error, /inconnu/);
});

test('loterie : la carte du jour va à un porteur de ticket', async () => {
	const a = await s.player('chanceux');
	await a.post('buyCard', { _type: ShopRequestType.CRT_TICKET });
	const demain = Date.now() + 86400000;
	clock.now = () => demain;
	try {
		await runLottery();
		assert.equal(await db.val('SELECT COUNT(*)::int FROM lotteries WHERE drawn AND winner IS NOT NULL'), 1);
		assert.notEqual((await a.page('cartes'))._lotteryWinner._name, 'personne');
	} finally {
		clock.now = () => Date.now();
	}
});

test('bazar : Mephistouf achète, refuse et s\'en va', async () => {
	const a = await s.player('vendeur');
	assert.equal((await a.page('cartes'))._deal, null, 'trop peu de cartes');
	await give(a, ...Array.from({ length: 20 }, (_, i) => i));
	await db.exec('UPDATE bazar SET offers = 4, mood = 1, offer = NULL WHERE player = $1', a.id);
	const d = (await a.page('cartes'))._deal;
	const before = await tokens(a), n = await db.val('SELECT SUM(n)::int FROM cards WHERE player = $1', a.id);
	const onSale = await a.post('sellCard', BazarRequest.BRT_OK);
	assert.equal(onSale._price, d._price);
	assert.equal(await tokens(a), before + d._price);
	assert.equal(await db.val('SELECT SUM(n)::int FROM cards WHERE player = $1', a.id), n - 1);
	assert.equal((await a.post('sellCard', BazarRequest.BRT_NO))._price, onSale._next._price);
	let r, price = 0;
	for (let i = 0; i < 40 && (r = await a.post('sellCard', BazarRequest.BRT_MORE))._price !== -1; i++) {
		assert.ok(r._price >= price);
		price = r._price;
	}
	assert.deepEqual(r, { _price: -1, _next: null });
	assert.equal((await a.page('cartes'))._deal, null);
});

test('quête réussie : la carte est donnée une seule fois', async () => {
	const { checkQuests, questsPage } = await import('../server/game/quests.mjs');
	const a = await s.player('comptable');
	for (let i = 0; i < 2; i++) await checkQuests(db, a.id, 30000);
	assert.equal(await db.val('SELECT n FROM cards WHERE player = $1 AND type = $2', a.id, CardType.LOUD_SPEAKER), 1);
	assert.equal((await questsPage(db, a.id))._list.filter(q => q._success).length, 2);
});

test('bonus quotidien : une fois par jour, inscrit dans l\'historique', async () => {
	const a = await s.player('econome');
	const before = await a.page('jetons');
	assert.deepEqual([before.ready, before.history.map(h => h.label)], [true, ['Cadeau de bienvenue']]);
	const [x, y] = await Promise.all([a.post('api/bonus'), a.post('api/bonus')]);
	assert.equal([x, y].filter(r => r.error).length, 1, 'deux clics, un seul bonus');
	assert.equal(await tokens(a), before.tokens + before.bonus);
	const demain = Date.now() + 86400000;
	clock.now = () => demain;
	try {
		assert.equal((await a.post('api/bonus')).tokens, before.tokens + 2 * before.bonus);
	} finally {
		clock.now = () => Date.now();
	}
	await a.post('buyCard', { _type: ShopRequestType.CRT_SINGLE });
	const end = await a.page('jetons');
	assert.deepEqual(end.history.map(h => h.n), [-50, before.bonus, before.bonus, before.tokens]);
	assert.equal(end.history.reduce((n, h) => n + h.n, 0), end.tokens);
});

test('forum : sujets, réponses, lecture et droits', async () => {
	const a = await s.player('auteur'), b = await s.player('lecteur');
	const calm = () => db.exec('UPDATE forum_posts SET created_at = created_at - interval \'1 minute\'');
	await b.page('forum');
	const { id } = await a.post('api/forum/thread', { title: ' Ma  main\n', text: 'Salut @lecteur' });
	assert.match((await a.post('api/forum/reply', { id, text: 'encore' })).error, /Patientez/);
	const seen = async j => (await j.page('forum')).threads.find(t => t.id === id);
	assert.equal((await seen(b)).fresh, 1);
	assert.equal((await seen(a)).fresh, 0);
	const page = await (await fetch(`${s.url}api/page/forum?t=${id}`, { headers: { cookie: b.cookie } })).json();
	assert.equal(page.data.messages[0].fresh, true);
	assert.equal(page.data.mentions.lecteur.id, b.id);
	assert.equal((await seen(b)).fresh, 0);
	const m = page.data.messages[0].id;
	for (const [action, body] of [['edit', { id: m, text: 'pirate' }], ['erase', { id: m }], ['pin', { id, yes: true }], ['close', { id, yes: true }]])
		assert.ok((await b.post('api/forum/' + action, body)).error, action);
	assert.deepEqual(await a.post('api/forum/edit', { id: m, title: 'Titre', text: 'corrigé' }), { ok: true });
	assert.equal((await seen(a)).title, 'Titre');
	for (let i = 0; i < 20; i++) {
		await calm();
		assert.equal((await b.post('api/forum/reply', { id, text: 'n' + i })).page, i < 19 ? 1 : 2);
	}
	assert.equal((await seen(a)).fresh, 20);
	assert.deepEqual(await a.post('api/forum/read-all'), { ok: true });
	assert.equal((await seen(a)).fresh, 0);
	await db.exec('UPDATE forum_threads SET closed = TRUE WHERE id = $1', id);
	await calm();
	assert.match((await b.post('api/forum/reply', { id, text: 'x' })).error, /fermé/);
	await db.exec('UPDATE forum_threads SET closed = FALSE WHERE id = $1', id);
	await db.exec('DELETE FROM forum_posts WHERE thread = $1 AND id <> $2', id, m);
	assert.deepEqual(await a.post('api/forum/erase', { id: m }), { rest: false });
	assert.equal(await seen(a), undefined);
	assert.ok((await a.post('api/forum/reply', { id: 'x', text: 'x' })).error);
	assert.ok((await a.post('api/forum/thread', { title: { a: 1 }, text: 'x' })).error);
});

test('les fruits se cumulent d\'une partie à l\'autre, sans plafond', async () => {
	const a = await s.player('gourmand');
	await db.exec('INSERT INTO fruits (player, fruit, n) SELECT $1, f, 499 FROM generate_series(0, 300) f', a.id);
	await give(a, CardType.MAGNET, CardType.SALT, CardType.POTION_BLUE, CardType.SCISSOR, CardType.HOURGLASS);
	const l = [];
	const cards = (await a.page('arene'))._cards.map(c => c._type).filter(t => t !== CardType.TRAINING);
	const find = (i, m) => m === 6 || i < cards.length && l.length < 6 && !l.includes(cards[i]) && ((l.push(cards[i]), find(i + 1, m + CARDS[cards[i]].mojo)) || (l.pop(), find(i + 1, m))) || i < cards.length && l.includes(cards[i]) && find(i + 1, m);
	assert.ok(find(0, 0));
	const { r, ended_at: end } = await jouer(a, l);
	assert.equal(end._err, 0);
	const eaten = {};
	for (const f of r.report.fruits) eaten[f] = (eaten[f] || 0) + 1;
	assert.ok(r.report.fruits.length > 0);
	assert.deepEqual((await a.page('fruits'))._list, Array.from({ length: 301 }, (_, f) => 499 + (eaten[f] || 0)));
	assert.ok(end._progression.every(x => x._lvl === 5), 'dernier niveau à 500');
});

test('forum : jeux de rôle tirés par le serveur', async () => {
	const calm = () => db.exec('UPDATE forum_posts SET created_at = created_at - interval \'1 minute\'');
	const read = async id => (await (await fetch(`${s.url}api/page/forum?t=${id}`)).json()).data.messages[0];
	const a = await s.player('roliste'), b = await s.player('moderateur');
	const { id } = await a.post('api/forum/thread', { title: 'Dés', text: '{D6} {d100} {lettre} {consonne} {voyelle} {pfc} {pf} {carte} {d7} {d20=999}' });
	const m = await read(id);
	assert.match(m.text, /^\{d6=[1-6]\} \{d100=\d{1,3}\} \{lettre=[A-Z]\} \{consonne=[^AEIOUY]\} \{voyelle=[AEIOUY]\} \{pfc=(Pierre|Papier|Ciseaux)\} \{pf=(Pile|Face)\} \{carte=(\d+|Valet|Dame|Roi|As) de (Trèfle|Pique|Cœur|Carreau)\} \{d7\} \{d20=(1?\d|20)\}$/);
	assert.doesNotMatch(m.text, /999/);
	// Impossible de relancer en modifiant ou en effaçant
	assert.match((await a.post('api/forum/edit', { id: m.id, text: 'raté' })).error, /tirage/);
	assert.match((await a.post('api/forum/erase', { id: m.id })).error, /tirage/);
	await calm();
	const other = await read((await a.post('api/forum/thread', { title: 'Sans', text: 'rien' })).id);
	for (const text of ['{d6}', '{d6=6}']) assert.match((await a.post('api/forum/edit', { id: other.id, text })).error, /nouveau message/);
	// La modération corrige le texte sans changer le résultat
	await db.exec('UPDATE players SET admin = TRUE WHERE id = $1', b.id);
	assert.deepEqual(await b.post('api/forum/edit', { id: m.id, text: m.text + ' corrigé' }), { ok: true });
	assert.equal((await read(id)).text, m.text + ' corrigé');
});

test('forum : on ne montre que les fruits mangés 500 fois', async () => {
	const a = await s.player('fruitier');
	await db.exec('INSERT INTO fruits (player, fruit, n) VALUES ($1, 12, 500), ($1, 13, 499)', a.id);
	assert.match((await a.post('api/forum/thread', { title: 'x', text: '{fruit=13}' })).error, /mangé ce fruit 500 fois/);
	const { id } = await a.post('api/forum/thread', { title: 'x', text: 'Voici {fruit=12}{fruit=13}{fruit=999} !' });
	const read = async () => (await (await fetch(`${s.url}api/page/forum?t=${id}`)).json()).data.messages[0];
	const m = await read();
	assert.equal(m.text, 'Voici {fruit=12} !');
	await a.post('api/forum/edit', { id: m.id, text: '{fruit=12}'.repeat(40) });
	assert.equal((await read()).text, '{fruit=12}'.repeat(30));
});

test('mains favorites', async () => {
	const a = await s.player('fidele'), b = await s.player('indecis');
	const keep = _hands => a.post('arene/favorites', { _hands });
	const kept = async j => (await j.page('arene'))._favorites;
	const hand = [CardType.TRAINING], hands = [hand, [6, 0, 4, 1]];
	assert.deepEqual(await kept(a), []);
	assert.deepEqual(await keep(hands), { ok: true });
	assert.deepEqual(await kept(a), hands);
	assert.deepEqual(await kept(b), []);
	for (const bad of [undefined, null, 'x', hand, [hand, null], [[]], [[999]], [[CardType.SALT]], [Array(7).fill(CardType.SALT)], Array(6).fill(hand)]) assert.match((await keep(bad)).error, /ne peuvent pas/);
	assert.deepEqual(await kept(a), hands);
	assert.deepEqual(await keep([]), { ok: true });
	assert.deepEqual(await kept(a), []);
	// La main unique d'avant devient la première
	await db.exec('UPDATE players SET favorite = $2 WHERE id = $1', a.id, JSON.stringify(hands[1]));
	for (let i = 0; i < 2; i++) await migrate();
	assert.deepEqual(await kept(a), [hands[1]]);
	assert.equal((await fetch(s.url + 'arene/favorites', { method: 'POST', headers: { 'X-Snake': '1' } })).status, 401);
});

test('commentaires sous un replay', async () => {
	const a = await s.player('commentateur'), b = await s.player('lecteur'), chief = await s.player('gardien');
	await db.exec('UPDATE players SET admin = TRUE WHERE id = $1', chief.id);
	const newGame = state => db.val('INSERT INTO games (player, seed, hand, state, score, ended_at, rec) VALUES ($1, 1, \'[5]\', $2, 10, now(), \'\') RETURNING id', a.id, state);
	const game = await newGame('done'), refused = await newGame('refused');
	const calm = () => db.exec('UPDATE comments SET created_at = created_at - interval \'1 minute\'');
	const read = async j => (await (await fetch(`${s.url}api/page/replay?id=${game}`, { headers: j ? { cookie: j.cookie } : {} })).json()).comments;
	const add = (j, text, id = game) => j.post('api/comment/add', { game: id, text });
	assert.deepEqual(await read(), { older: 0, comments: [], mentions: {} });

	const r = await add(a, '  Bien joué @Lecteur <b>\u202E {fruit=1} ' + 'x'.repeat(2000));
	assert.equal(r.comments[0].text.length, 1000 - '{fruit=1}'.length);
	assert.deepEqual(r.mentions, { lecteur: { id: b.id, pseudo: 'lecteur' } });
	assert.match((await add(a, 'encore')).error, /Patientez/);
	for (const [text, id, e] of [['  ', game, /vide/], [{}, game, /vide/], ['x', refused, /n'existe pas/], ['x', 'a', /n'existe pas/], ['{fruit=1}', game, /500 fois/]]) assert.match((await add(b, text, id)).error, e);
	assert.ok((await add(b, 'Merci {d6}')).comments[0].text.startsWith('Merci {d6='));
	assert.deepEqual((await read()).comments.map(c => [c.pseudo, c.deletable]), [['commentateur', false], ['lecteur', false]], 'sans compte');
	assert.deepEqual((await read(a)).comments.map(c => c.deletable), [true, false]);
	assert.deepEqual((await read(b)).comments.map(c => c.deletable), [false, false], 'un tirage reste');
	assert.deepEqual((await read(chief)).comments.map(c => c.deletable), [true, true]);

	const [first, roll] = (await read()).comments.map(c => c.id);
	assert.match((await b.post('api/comment/erase', { id: first })).error, /ne pouvez pas/);
	assert.match((await b.post('api/comment/erase', { id: roll })).error, /tirage/);
	assert.deepEqual(await a.post('api/comment/erase', { id: first }), { ok: true });
	assert.match((await a.post('api/comment/erase', { id: first })).error, /plus/);
	const { comments } = await (await fetch(s.url + 'api/admin/comments', { headers: { cookie: chief.cookie } })).json();
	assert.deepEqual(comments.map(c => [c.id, c.game, c.pseudo, c.author, c.score]), [[roll, game, 'lecteur', 'commentateur', 10]]);
	assert.ok((await b.post('api/admin/comment', { id: roll })).error);
	assert.deepEqual(await chief.post('api/admin/comment', { id: roll }), { ok: true });

	await db.exec('INSERT INTO comments (game, player, text) SELECT $1, $2, i::text FROM generate_series(1, 45) i', game, a.id);
	let l = await read();
	const seen = [];
	for (const older of [25, 5, 0]) {
		assert.equal(l.older, older);
		seen.unshift(...l.comments.map(c => +c.text));
		l = await b.post('api/comment/list', { game, before: l.comments[0].id });
	}
	assert.deepEqual(seen, Array.from({ length: 45 }, (_, i) => i + 1));
	await calm();
	await db.exec('UPDATE players SET muted_until = now() + interval \'1 hour\' WHERE id = $1', b.id);
	assert.match((await add(b, 'chut')).error, /retiré la parole/);
	const guest = (action, body) => fetch(s.url + 'api/comment/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Snake': '1' }, body: JSON.stringify(body) });
	assert.equal((await guest('add', { game, text: 'x' })).status, 401);
	assert.equal((await (await guest('list', { game })).json()).comments.length, 20);
	await db.exec('DELETE FROM games WHERE id = ANY($1::int[])', [game, refused]);
	assert.equal(await db.val('SELECT COUNT(*)::int FROM comments'), 0);
});

test('stats de l\'ancien Snake de Twinoid', async () => {
	const [a, b, c, d] = [await s.player('ancien'), await s.player('nouveau'), await s.player('absent'), await s.player('panne')];
	const profile = async j => (await (await fetch(`${s.url}api/page/joueur?id=${j.id}`)).json()).data.twinoid;
	const all = [...Array(301).keys()].map(n => (n < 26 ? '' : String.fromCharCode(96 + Math.floor(n / 26))) + String.fromCharCode(97 + n % 26));
	assert.equal(all.at(-1), 'ko');
	const titles = ['questa_0', 'questa_1', 'questb_0', 'questc_0', 'questd_0', 'queste_0', 'questf_0', 'collec_0', 'lot_0', 'lot_1', 'wdraft_0', 'wdraft_1'];
	linkTwinoid('ancien', 7, { stats: [...all.map(k => ({ stat_key: k, score: 500 })), { stat_key: 'lot', score: 4 }, { stat_key: 'wdraft', score: 6 }], rewards: [...all.map(k => k + '_0'), ...titles].map(k => ({ achievement_key: '33_' + k })) });
	assert.equal(await profile(a), null);
	const { twinoid } = await a.post('api/twinoid', {});
	assert.deepEqual([twinoid.name, twinoid.points, twinoid.titles.length, twinoid.images.length, twinoid.eaten, twinoid.discovered, twinoid.lotteries, twinoid.tournaments], ['Ancien ancien', 1000, 12, 301, 150500, 301, 4, 6]);
	assert.deepEqual(await profile(a), twinoid);
	// Des valeurs bizarres ne comptent pas
	linkTwinoid('nouveau', 8, { stats: [{ stat_key: 'b', score: -5 }, { stat_key: 'zz', score: 9 }, { stat_key: 'c', score: 'x' }, null, { stat_key: 'd', score: 3 }], rewards: [{ achievement_key: '33_zz_0' }, { achievement_key: '33_a_0' }, { achievement_key: '33_a_0' }, null] });
	assert.deepEqual((await b.post('api/twinoid', {})).twinoid, { name: 'Ancien nouveau', points: 2, titles: [], images: [0], eaten: 3, discovered: 1, lotteries: 0, tournaments: 0 });
	assert.deepEqual((await a.page('classement'))._olds.map(x => [x.pseudo, x.points]), [['ancien', 1000], ['nouveau', 2]]);
	await db.exec('UPDATE players SET banned = TRUE WHERE id = $1', b.id);
	assert.equal((await a.page('classement'))._olds.length, 1);
	linkTwinoid('absent', null);
	assert.match((await c.post('api/twinoid', {})).error, /relié à aucun compte Twinoid/);
	linkTwinoid('absent', 9, { stats: [], rewards: [] });
	assert.match((await c.post('api/twinoid', {})).error, /aucune statistique de Snake pour votre compte Twinoid « Ancien absent »/);
	assert.match((await d.post('api/twinoid', {})).error, /ne répond pas/);
	assert.equal(await profile(d), null);
	// Une panne n'efface pas ce qui est déjà montré
	fake.others.clear();
	assert.match((await a.post('api/twinoid', {})).error, /ne répond pas/);
	assert.equal((await profile(a)).points, 1000);
	await a.post('api/twinoid/remove', {});
	assert.equal(await profile(a), null);
	for (let i = 0; i < 5; i++) await d.post('api/twinoid', {});
	assert.match((await d.post('api/twinoid', {})).error, /Trop de demandes/);
	assert.equal((await fetch(s.url + 'api/twinoid', { method: 'POST', headers: { 'X-Snake': '1' } })).status, 401);
});

test('avatar et fiche du joueur', async () => {
	const a = await s.player('coquet'), b = await s.player('curieux');
	const head = (w, h) => Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xC0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3]), Buffer.alloc(20)]);
	const image = b => 'data:image/jpeg;base64,' + b.toString('base64');
	for (const fake of [image(head(800, 110)), image(Buffer.from('<svg onload=x>')), 'x', 5]) assert.ok((await a.post('api/avatar', { image: fake })).error);
	assert.deepEqual(await a.post('api/avatar', { image: image(head(110, 110)) }), { ok: true });
	const profile = async (j, id) => (await (await fetch(`${s.url}api/page/joueur?id=${id}`, { headers: { cookie: j.cookie } })).json()).data;
	const f = await profile(b, a.id);
	const r = await fetch(new URL(f.avatar, s.url));
	assert.equal(r.headers.get('content-type'), 'image/jpeg');
	assert.deepEqual(Buffer.from(await r.arrayBuffer()), head(110, 110));
	assert.deepEqual([f.me, f.friend, f.cards.length, f.quests, f.totalQuests], [false, false, 8, 0, 7]);
	await b.post('api/friend', { id: a.id, add: true });
	assert.equal((await profile(b, b.id)).friends[0].pseudo, 'coquet');
	await a.post('api/avatar', { image: null });
	assert.match((await profile(a, a.id)).avatar, /avatar\.gif$/);
});

test('un joueur connecté arrive dans l\'arène, les anciennes adresses marchent', async () => {
	const a = await s.player('presse');
	const to = async (page, cookie = a.cookie) => (await fetch(s.url + page, { headers: { cookie }, redirect: 'manual' })).headers.get('location');
	assert.equal(await to(''), '/arene');
	assert.equal(await to('', ''), null);
	assert.equal(await to('arene', ''), '/');
	assert.equal(await to('game'), '/arene');
	assert.equal(await to('game/replay?id=12'), '/replay?id=12');
});

test('sans session ni en-tête du jeu, rien n\'est accepté', async () => {
	assert.equal((await fetch(s.url + 'buyCard', { method: 'POST' })).status, 403);
	assert.equal((await fetch(s.url + 'buyCard', { method: 'POST', headers: { 'X-Snake': '1' } })).status, 401);
	assert.equal((await fetch(s.url + 'nimporte')).status, 404);
});

test('tournoi : inscription, draft, partie et prix', async () => {
	const j6 = [];
	for (let i = 0; i < 6; i++) j6.push(await s.player('tournoi' + i));
	await db.exec('UPDATE players SET tokens = 500 WHERE pseudo LIKE \'tournoi%\'');
	let t0 = instant(day(), 18.5);
	clock.now = () => t0;
	const open = (j, first) => new Promise((ok, ko) => {
		const ws = new WebSocket(s.url.replace('http', 'ws') + 'ws', { headers: { cookie: j.cookie, origin: s.url.slice(0, -1) } });
		ws.received = [];
		ws.on('open', () => ws.send(JSON.stringify(first)));
		ws.on('message', m => {
			const read = x => x.i === DraftMsg.MSG_MULTI.i ? x.m.forEach(read) : (ws.received.push(x), ws.ask?.(x));
			read(JSON.parse(m));
			ok(ws);
		});
		ws.on('error', ko);
	});
	try {
		assert.equal((await j6[0].page('tournoi'))._draft._step.i, DraftStep.DST_SUBSCRIBE.i);
		const links = [];
		for (const j of j6) {
			const w = await open(j, DraftCmd.CMD_SUBSCRIBE(''));
			assert.equal(w.received[0].ok, true);
			w.close();
			assert.equal(await tokens(j), 0);
			const c = await open(j, DraftCmd.CMD_HELLO);
			assert.equal(c.received[0].i, DraftMsg.MSG_INIT.i);
			links.push(c);
		}
		// Chacun prend toujours la première carte, sauf le dernier qui laisse passer le temps
		const done = Promise.all(links.map((ws, i) => new Promise(ok => {
			ws.ask = m => {
				if (m.i === DraftMsg.MSG_PACK.i && i < 5) ws.send(JSON.stringify(DraftCmd.CMD_CHOOSE(m.a[0])));
				if (m.i === DraftMsg.MSG_END_DRAFT.i) ok();
			};
			ws.received.filter(m => m.i === DraftMsg.MSG_PACK.i).forEach(ws.ask);
		})));
		const time = setInterval(() => { t0 += 80000; tick(); }, 60);
		await done;
		clearInterval(time);
		links.forEach(w => w.close());
		const page = await j6[0].page('tournoi');
		assert.equal(page._draft._step.i, DraftStep.DST_PLAY.i);
		assert.equal(page._cards.length, 10);
		assert.equal(page._draft._step.players.length, 6);
		const card = page._cards.find(c => CARDS[c._type].mojo > 0 && c._type !== CardType.TRAINING)._type;
		const { r, ended_at: end } = await jouer(j6[0], [card], 'tournoi');
		assert.equal(end._err, 0);
		assert.equal((await j6[0].post('tournoi/start', { _cards: [card], _v: Data.GAME_VERSION }))._id === -3 || page._cards.filter(c => c._type === card).length > 1, true);
		t0 += 2 * 3600000;
		await tick();
		assert.equal(await tokens(j6[0]), r.report.score > 0 ? 200 : 0);
		assert.equal(await db.val('SELECT state FROM tournaments ORDER BY id DESC LIMIT 1'), 'done');
		const late = await j6[1].post('tournoi/start', { _cards: [card], _v: Data.GAME_VERSION });
		assert.equal(late._id, -4);
	} finally {
		clock.now = () => Date.now();
	}
});

test('tournoi incomplet à la fermeture : annulé et remboursé', async () => {
	const a = await s.player('solitaire');
	await db.exec('UPDATE players SET tokens = 600 WHERE id = $1', a.id);
	const { subscribe } = await import('../server/game/tournament.mjs');
	clock.now = () => instant(day(Date.now()), 19);
	try {
		assert.equal((await subscribe(a.id)).ok, true);
		assert.equal(await tokens(a), 100);
		clock.now = () => instant(day(Date.now()), 20);
		await tick();
		assert.equal(await tokens(a), 600);
	} finally {
		clock.now = () => Date.now();
	}
});

test('seule Essai ne se tire jamais', () => {
	const views = new Set();
	for (let i = 0; i < 20000; i++) for (const t of [drawCard(i % 2 > 0), drawDailyCard(), ...drawPack(i % 2 > 0)]) views.add(t);
	assert.ok(!views.has(CardType.TRAINING));
	assert.equal(views.size, CARDS.length - 1, 'toutes les autres sortent');
});
