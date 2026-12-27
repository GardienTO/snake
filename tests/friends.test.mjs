import assert from 'node:assert/strict';
import { after, before, mock, test } from 'node:test';
import { ScoreSection } from '../src/js/common/Protocol.js';

process.env.SNAKE_ETWIN_FRIENDS = '1';
const { db, fake, launchServer, uuid } = await import('./helpers.mjs');

let s;
before(async () => s = await launchServer());
after(() => s.close());

const names = async j => (await j.post('selScore', { _s: ScoreSection.SS_FRIENDS }))._list.map(l => l._name).sort();
const later = () => mock.timers.tick(61000);

test('les amis Eternaltwin comptent dans « mes amis »', async t => {
	let answer = [200, { items: [{ user: { id: uuid('Bob') } }, { user: { id: uuid('Absent') } }] }], calls = 0;
	fake.friends = () => (calls++, answer);
	const [a, b, c, d] = await Promise.all(['Alice', 'Bob', 'Carole', 'David'].map(s.player));
	for (const j of [a, b, c, d]) await db.exec('INSERT INTO games (player, state, score, hand, seed, ended_at) VALUES ($1, \'done\', 100, \'[]\', 1, now())', j.id);
	await a.post('api/friend', { id: c.id, add: true });
	assert.equal((await s.begin()).target.searchParams.get('scope'), 'base friends:read');

	assert.deepEqual(await names(a), ['Alice', 'Bob', 'Carole']);
	assert.deepEqual(await names(a), ['Alice', 'Bob', 'Carole']);
	assert.equal(calls, 1, 'une seule lecture par minute');
	const card = await (await fetch(`${s.url}api/page/joueur?id=${a.id}`, { headers: { cookie: d.cookie } })).json();
	assert.deepEqual(card.data.friends.map(f => f.pseudo), ['Carole'], 'pas montrés aux autres');

	mock.timers.enable({ apis: ['Date'], now: Date.now() });
	t.after(() => mock.timers.reset());
	answer = [500, {}];
	later();
	assert.deepEqual(await names(a), ['Alice', 'Bob', 'Carole'], 'en panne : la dernière liste');
	answer = [403, { error: 'missing scope friends:read' }];
	later();
	assert.deepEqual(await names(a), ['Alice', 'Carole'], 'permission retirée');
	calls = 0;
	later();
	await names(a);
	assert.equal(calls, 0, 'plus redemandé avant la prochaine connexion');
});

test('sans la permission, le classement et la connexion marchent', async () => {
	fake.friends = null;
	assert.deepEqual(await names(await s.player('Alice')), ['Alice', 'Carole']);
});
