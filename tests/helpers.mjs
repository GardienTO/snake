import { createHash } from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import { Worker } from 'node:worker_threads';
import { PGlite } from '@electric-sql/pglite';
import { Data } from '../src/js/common/Data.js';

const freePort = () => new Promise(ok => {
	const s = net.createServer().listen(0, '127.0.0.1', () => {
		const { port } = s.address();
		s.close(() => ok(port));
	});
});
const [port, etwinPort] = [await freePort(), await freePort()];
export const serverEnv = {
	PORT: String(port), WSS_PORT: '', HOST: '127.0.0.1', SELF_URL: `http://127.0.0.1:${port}`, DATABASE_URL: 'postgres://personne@127.0.0.1:1/rien',
	ETERNALTWIN_URL: `http://127.0.0.1:${etwinPort}`, SNAKE_ETWIN_API: '', SNAKE_ETWIN_FORUM: process.env.SNAKE_ETWIN_FORUM ?? '', SNAKE_ETWIN_FRIENDS: process.env.SNAKE_ETWIN_FRIENDS ?? '', ETERNALTWIN_CLIENT_ID: 'snake@clients', ETERNALTWIN_CLIENT_SECRET: 'dev_secret', SNAKE_ADMINS: 'Patronne',
};
Object.assign(process.env, serverEnv);
const { db, closeDb, migrate, openDb } = await import('../server/core/db.mjs');
const { startServer } = await import('../server/server.mjs');
export { db, migrate };

// PostgreSQL en mémoire, avec les méthodes d'un pool de « pg » ; une seule connexion, chacun son tour
async function memoryDb() {
	const lite = await PGlite.create();
	const parsers = { 20: Number, 1082: v => v, 1700: Number };
	const run = async (sql, p) => {
		const r = p ? await lite.query(sql, p, { parsers }) : (await lite.exec(sql)).at(-1);
		return { rows: r?.rows ?? [], rowCount: r?.affectedRows || r?.rows.length || 0 };
	};
	let queue = Promise.resolve();
	const take = () => {
		let release;
		const before = queue;
		queue = new Promise(r => release = r);
		return before.then(() => release);
	};
	return {
		on() { },
		async query(sql, p) {
			const release = await take();
			return run(sql, p).finally(release);
		},
		async connect() {
			return { query: run, release: await take() };
		},
		end: () => lite.close(),
	};
}

// Eternaltwin réduit à la connexion : le code est le nom du compte. Un test peut lui ajouter un forum, des amis (nom -> réponse), ou d'autres adresses : chemin -> [statut, réponse].
export const fake = { forum: null, withoutForum: new Set(), friends: null, others: new Map() };
export const uuid = name => createHash('md5').update(name).digest('hex').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
const eternaltwin = () => new Promise(ok => {
	const s = http.createServer(async (req, res) => {
		let body = '';
		for await (const c of req) body += c;
		const token = req.headers.authorization?.replace('Bearer ', '');
		const basic = 'Basic ' + Buffer.from('snake@clients:dev_secret').toString('base64');
		const name = token && decodeURIComponent(token);
		const [status, response] = fake.others.get(req.url) ?? (fake.forum && req.url.startsWith('/api/v1/forum/') ? fake.forum(req.method, req.url.slice(14), name, body && JSON.parse(body)) : req.url === '/oauth/token' && token === basic && JSON.parse(body).code !== 'refuse' ? [200, { access_token: encodeURIComponent(JSON.parse(body).code) }]
			: fake.friends && req.url === '/api/v1/friends/in_app' ? fake.friends(name) : req.url === '/api/v1/auth/self' ? [200, { type: 'AccessToken', user: { id: uuid(name), display_name: { current: { value: name.split('#')[0] } } }, scopes: { forum_write: !fake.withoutForum.has(name), friends_read: !!fake.friends } }] : [401, {}]);
		res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(response));
	});
	s.listen(etwinPort, '127.0.0.1', () => ok(s));
});

export async function launchServer() {
	openDb(await memoryDb());
	await migrate();
	const etwin = await eternaltwin(), s = await startServer();
	const url = `http://127.0.0.1:${port}/`;
	let visitors = 0;
	const cookieOf = r => r.headers.getSetCookie().findLast(c => /^snake_session=./.test(c))?.split(';')[0];
	const begin = async (visitor = `10.0.0.${++visitors}`) => {
		const headers = { 'X-Forwarded-For': visitor };
		const r = await fetch(url + 'auth/etwin', { headers, redirect: 'manual' });
		const target = new URL(r.headers.get('location')), cookie = cookieOf(r);
		const comeBack = (p, c = cookie) => fetch(url + 'auth/etwin?' + new URLSearchParams({ state: target.searchParams.get('state'), ...p }), { headers: { ...headers, cookie: c }, redirect: 'manual' });
		return { target, cookie, comeBack };
	};
	const player = async pseudo => {
		const cookie = cookieOf(await (await begin()).comeBack({ code: pseudo }));
		return {
			pseudo, cookie,
			id: await db.val('SELECT id FROM players WHERE etwin_id = $1', uuid(pseudo)),
			page: async name => (await (await fetch(url + 'api/page/' + name, { headers: { cookie } })).json()).data,
			async post(action, body) {
				const r = await fetch(url + action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Snake': '1', cookie }, body: JSON.stringify(body) });
				return r.json();
			},
		};
	};
	return {
		url, player, begin,
		async close() {
			await s.close();
			etwin.closeAllConnections();
			etwin.close();
			await closeDb();
		},
	};
}

// Relie un compte à un compte Twinoid, avec ses archives de Snake
export function linkTwinoid(pseudo, id, archives) {
	fake.others.set('/api/v1/users/' + uuid(pseudo), [200, { links: { twinoid: { current: id && { user: { id: String(id), display_name: { current: { value: 'Ancien ' + pseudo } } } } } } }]);
	fake.others.set(`/api/v1/archive/twinoid/users/${id}/rewards/33`, [200, archives]);
}

export const bot = (seed, hand, version = Data.GAME_VERSION) => new Promise((ok, ko) => {
	const w = new Worker(new URL('./robot.mjs', import.meta.url), { workerData: { seed, hand, version } });
	w.on('message', r => r.error ? ko(new Error(r.error)) : ok(r));
	w.on('error', ko);
});
