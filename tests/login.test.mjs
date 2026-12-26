import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { db, launchServer, serverEnv, uuid } from './helpers.mjs';

let s;
before(async () => s = await launchServer());
after(() => s.close());

const players = () => db.val('SELECT COUNT(*)::int FROM players');

test('Eternaltwin est la seule entrée', async () => {
	const { target, cookie } = await s.begin();
	assert.equal(target.origin, serverEnv.ETERNALTWIN_URL);
	assert.equal(target.pathname, '/oauth/authorize');
	assert.equal(target.searchParams.get('redirect_uri'), s.url + 'auth/etwin');
	assert.equal(target.searchParams.get('scope'), 'base');
	assert.equal((await fetch(s.url + 'arene', { headers: { cookie }, redirect: 'manual' })).status, 302, 'pas encore connecté');
	const enter = path => fetch(s.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Snake': '1' }, body: '{"pseudo":"intrus"}' });
	for (const c of ['api/connexion', 'api/inscription']) assert.equal((await enter(c)).status, 404, c);
	assert.equal(await players(), 0);
});

test('un compte Eternaltwin est un joueur, toujours le même', async () => {
	const a = await s.player('Alice');
	assert.deepEqual(await db.one('SELECT pseudo, etwin_id, admin FROM players WHERE id = $1', a.id), { pseudo: 'Alice', etwin_id: uuid('Alice'), admin: false });
	assert.equal((await s.player('Alice')).id, a.id);
	const b = await s.player('Alice#2');
	assert.notEqual(b.id, a.id);
	assert.equal(await db.val('SELECT pseudo FROM players WHERE id = $1', b.id), 'Alice2', 'nom déjà pris');
});

test('deux retours en même temps ne font qu\'un joueur', async () => {
	const before = await players();
	const l = await Promise.all(Array.from({ length: 4 }, () => s.player('Jumeau')));
	assert.equal(new Set(l.map(j => j.id)).size, 1);
	assert.equal(await players(), before + 1);
});

test('retours refusés', async () => {
	const before = await players(), p = await s.begin(), other = await s.begin();
	assert.equal((await p.comeBack({ code: 'Bob', state: 'x' })).status, 400, 'state inventé');
	assert.equal((await p.comeBack({ code: 'Bob' }, other.cookie)).status, 400, 'state d\'un autre visiteur');
	assert.equal((await p.comeBack({ code: 'Bob' }, '')).status, 400, 'sans cookie');
	assert.equal((await p.comeBack({ error: 'access_denied' })).status, 400);
	assert.equal((await p.comeBack({ code: 'refuse' })).status, 502);
	assert.equal(await players(), before);
	assert.equal((await p.comeBack({ code: 'Bob' })).headers.get('location'), '/arene');
	assert.equal((await p.comeBack({ code: 'Bob' })).status, 400, 'un retour ne sert qu\'une fois');
});

test('la connexion ramène au replay qu\'on regardait', async () => {
	for (const [id, to] of [['12', '/replay?id=12'], ['//mechant.example', '/arene'], ['1&replay=2', '/arene'], ['-1', '/arene']]) {
		const r = await fetch(`${s.url}auth/etwin?replay=${id}`, { redirect: 'manual' }), state = new URL(r.headers.get('location')).searchParams.get('state');
		const back = await fetch(`${s.url}auth/etwin?state=${state}&code=Bob`, { headers: { cookie: r.headers.getSetCookie()[0].split(';')[0] }, redirect: 'manual' });
		assert.equal(back.headers.get('location'), to, id);
	}
});

test('un banni ne revient pas, SNAKE_ADMINS nomme les administrateurs', async () => {
	const b = await s.player('Banni');
	await db.exec('UPDATE players SET banned = TRUE WHERE id = $1', b.id);
	assert.equal((await (await s.begin()).comeBack({ code: 'Banni' })).status, 403);
	const chief = await s.player('Patronne');
	assert.equal((await fetch(s.url + 'admin', { headers: { cookie: chief.cookie } })).status, 200);
	const c = await s.player('Cheffe');
	await db.exec('UPDATE players SET admin = TRUE WHERE id = $1', c.id);
	assert.match((await c.post('api/admin/player', { id: chief.id, action: 'admin', yes: false })).error, /SNAKE_ADMINS/);
});

test('le serveur ne démarre pas sans ses réglages', () => {
	const index = fileURLToPath(new URL('../server/index.mjs', import.meta.url));
	const start = extra => {
		const { status, stderr } = spawnSync(process.execPath, [index], { env: { ...process.env, ...extra }, encoding: 'utf8', timeout: 20000 });
		assert.equal(status, 1);
		return stderr;
	};
	for (const name of ['ETERNALTWIN_URL', 'ETERNALTWIN_CLIENT_ID', 'ETERNALTWIN_CLIENT_SECRET', 'DATABASE_URL', 'SELF_URL']) assert.match(start({ [name]: '' }), new RegExp(`${name} est obligatoire`));
	assert.match(start({ SELF_URL: 'https://snake.example' }), /refusé en https/);
	assert.match(start({ ETERNALTWIN_CLIENT_SECRET: 'vrai', SNAKE_ADMINS: 'Alice' }), /ids Eternaltwin attendus/);
	assert.match(start({}), /base de données inaccessible/);
});
