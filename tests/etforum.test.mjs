import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { Worker } from 'node:worker_threads';
import { fromHtml, toMarktwin } from '../server/game/marktwin.mjs';

process.env.SNAKE_ETWIN_FORUM = 'snake';
const { db, fake, launchServer, uuid } = await import('./helpers.mjs');

// Le temps avance à la demande : les copies sont relues au bout de quelques secondes
const now = Date.now;
let offset = 0;
Date.now = () => now() + offset;
const later = () => offset += 60000;

// Le forum d'Eternaltwin, réduit à une section
const section = { id: uuid('section'), key: 'snake' };
let threads = [], numbers = 0, outage = false;
const date = () => new Date(Date.now() + ++numbers).toISOString();
const revision = html => ({ id: uuid('v' + ++numbers), time: date(), content: { html } });
const message = (name, html) => ({
	id: uuid('m' + ++numbers), ctime: date(), revisions: { items: [revision(html)], count: 1 },
	author: name ? { type: 'UserForumActor', user: { id: uuid(name), display_name: { current: { value: name } } } } : { type: 'RoleForumActor' },
});
const fresh = (name, title, html) => {
	const t = { id: uuid('s' + ++numbers), title, ctime: date(), is_pinned: false, is_locked: false, section, l: [message(name, html)] };
	threads.unshift(t);
	return t;
};
const page = (l, q) => ({ count: l.length, items: l.slice(+q.get('offset'), +q.get('offset') + 2) });
fake.forum = (method, path, name, body) => {
	if (outage) return [500, {}];
	const u = new URL(path, 'http://x'), [what, id] = u.pathname.slice(1).split('/');
	if (method !== 'GET' && (!name || fake.withoutForum.has(name))) return [name === 'perdu' ? 401 : 403, {}];
	if (what === 'sections') {
		if (method === 'GET') return [200, { ...section, threads: page(threads.map(({ l, ...t }) => ({ ...t, posts: { count: l.length }, last_post: { id: l.at(-1).id } })), u.searchParams) }];
		const { l, ...t } = fresh(name, body.title, body.body);
		return [200, { ...t, posts: { count: 1, items: l } }];
	}
	if (what === 'threads') {
		const s = threads.find(t => t.id === id);
		if (!s) return [404, {}];
		const { l, ...t } = s;
		if (method === 'GET') return [200, { ...t, posts: page(l, u.searchParams) }];
		if (t.is_locked) return [403, {}];
		l.push(message(name, body.body));
		return [200, l.at(-1)];
	}
	const m = threads.map(t => t.l.at(-1)).find(p => p.id === id && p.author.user?.id === uuid(name));
	if (!m) return [403, {}];
	if (body.last_revision_id !== m.revisions.items.at(-1).id) return [409, {}];
	m.revisions = { items: [...m.revisions.items, revision(body.content)], count: m.revisions.count + 1 };
	return [200, m];
};

let s, a;
before(async () => {
	s = await launchServer();
	a = await s.player('Alice');
});
after(() => s.close());

const read = (j, t) => j.page('forum' + (t ? '?t=' + t : ''));

test('la connexion demande la permission, et ramène au forum', async () => {
	const { target, cookie } = await s.begin();
	assert.equal(target.searchParams.get('scope'), 'base forum:write');
	const enter = async q => {
		const r = await fetch(`${s.url}auth/etwin?forum=${q}`, { redirect: 'manual' });
		const state = new URL(r.headers.get('location')).searchParams.get('state');
		const c = r.headers.getSetCookie()[0].split(';')[0];
		return (await fetch(`${s.url}auth/etwin?state=${state}&code=Zoe`, { headers: { cookie: c }, redirect: 'manual' })).headers.get('location');
	};
	assert.ok(cookie);
	assert.equal(await enter('12'), '/forum?t=12');
	assert.equal(await enter('//mechant.example'), '/forum');
	fake.withoutForum.add('Refus');
	const r = await s.player('Refus');
	assert.equal((await read(r)).noAccess, true);
	assert.match((await r.post('api/forum/thread', { title: 'Non', text: 'non' })).error, /reconnectez-vous/);
	assert.equal((await read(a)).noAccess, false);
	assert.doesNotMatch(JSON.stringify(await read(a)), /acces":"/, 'le jeton ne sort pas du serveur');
});

test('un sujet de là-bas se lit ici, sans tirage ni fruit inventés', async () => {
	const t = fresh('Inconnu', 'Bonjour', 'Un <strong>gras</strong> {d6=6} {fruit=12} &lt;script&gt;');
	t.l.push(message(null, 'Un modérateur'), message('Alice', 'Moi'), { ...message('Inconnu', ''), revisions: { count: 2, items: [revision(null)] } });
	later();
	const l = (await read(a)).threads.find(x => x.title === 'Bonjour');
	assert.deepEqual([l.pseudo, l.player, l.replies, l.last_pseudo], ['Inconnu', null, 2, 'Alice']);
	const d = await read(a, l.id);
	assert.deepEqual(d.messages.map(m => [m.pseudo, m.player, m.moderation, m.editable, m.deletable]),
		[['Inconnu', null, false, false, false], ['Modération', null, true, false, false], ['Alice', a.id, false, true, false]]);
	assert.equal(d.messages[0].text, 'Un **gras** [d6 : 6]  <script>');
	assert.equal(d.thread.url.endsWith('/forum/threads/' + t.id), true);
	// Un auteur qui se met à jouer retrouve ses messages
	const i = await s.player('Inconnu');
	later();
	assert.equal((await read(a, l.id)).messages[0].player, i.id);
	t.title = 'Renommé';
	t.is_locked = true;
	t.l.splice(1, 1);
	later();
	const after = await read(a, l.id);
	assert.deepEqual([after.thread.title, after.thread.closed, after.messages.length], ['Renommé', true, 2]);
	assert.match((await a.post('api/forum/reply', { id: l.id, text: 'x' })).error, /fermé/);
	threads = threads.filter(x => x !== t);
	later();
	assert.equal((await read(a)).threads.some(x => x.id === l.id), false);
});

test('écrire, répondre et modifier passent par Eternaltwin', async () => {
	const { id } = await a.post('api/forum/thread', { title: 'X', text: 'Je lance {d6}' });
	const t = threads[0];
	assert.equal(t.title, 'X…');
	assert.match(t.l[0].revisions.items[0].content.html, /^Je lance _Dé à 6 faces : [1-6]_$/);
	assert.match((await a.post('api/forum/reply', { id, text: 'vite' })).error, /Patientez/);
	later();
	let d = await read(a, id);
	assert.match(d.messages[0].text, /^Je lance \{d6=[1-6]\}$/, 'le tirage reste');
	assert.match((await a.post('api/forum/edit', { id: d.messages[0].id, text: 'triche' })).error, /tirage/);
	const b = await s.player('Bob');
	assert.deepEqual(await b.post('api/forum/reply', { id, text: 'Ma //réponse//' }), { page: 1 });
	d = await read(b, id);
	assert.deepEqual(await b.post('api/forum/edit', { id: d.messages[1].id, text: '__Mieux__' }), { ok: true });
	assert.match((await a.post('api/forum/edit', { id: d.messages[1].id, text: 'pirate' })).error, /ne pouvez pas/);
	assert.match((await b.post('api/forum/erase', { id: d.messages[1].id })).error, /Eternaltwin/);
	later();
	d = await read(b, id);
	assert.equal(d.messages[1].text, '__Mieux__');
	assert.ok(d.messages[1].edited_at);
	t.l.push(message('Inconnu', 'dernier'));
	assert.match((await b.post('api/forum/edit', { id: d.messages[1].id, text: 'trop tard' })).error, /refuse ce message/);
	const deux = await Promise.all([1, 2].map(n => b.post('api/forum/thread', { title: 'Double', text: 'clic ' + n })));
	assert.equal(deux.filter(r => r.id).length, 1, 'un seul envoi à la fois');
});

test('un ancien sujet continue là-bas, et reste si sa suite est supprimée', async () => {
	const b = await s.player('Bob');
	const id = await db.val('INSERT INTO forum_threads (title, player, sticky, last_post_at) VALUES (\'Vieux\', $1, TRUE, now() - interval \'9 days\') RETURNING id', a.id);
	await db.exec('INSERT INTO forum_posts (thread, player, text, created_at) VALUES ($1, $2, \'Avant\', now() - interval \'9 days\')', id, a.id);
	later();
	assert.deepEqual(await b.post('api/forum/reply', { id, text: 'Après' }), { page: 1 });
	later();
	const l = (await read(b)).threads.filter(x => x.title === 'Vieux');
	assert.equal(l.length, 1, 'pas de double');
	assert.deepEqual([l[0].id, l[0].player, l[0].sticky, l[0].replies], [id, a.id, true, 1]);
	threads = threads.filter(t => t.title !== 'Vieux');
	later();
	const d = await read(b, id);
	assert.deepEqual([d.messages.map(m => m.text), d.thread.url], [['Avant'], null]);
});

test('pages du forum partagé', { skip: !existsSync(new URL('../public/index.html', import.meta.url)) && 'site non construit' }, async () => {
	fresh('Sans compte', 'Page', 'Bonjour à tous');
	later();
	const { id } = (await read(a)).threads.find(x => x.title === 'Page'), refusal = await s.player('Refus');
	const open = (search, cookie) => new Promise((ok, ko) => {
		const w = new Worker(new URL('./fake-page.mjs', import.meta.url), { workerData: { url: s.url, page: 'forum', cookie, search } });
		w.on('message', ok);
		w.on('error', ko);
	});
	await Promise.all([['', a.cookie, /Nouveau sujet.*Sans compte.*Forum partagé avec Eternaltwin/s], ['?t=' + id, a.cookie, /Sans compte.*Bonjour à tous.*Votre réponse.*Forum partagé/s],
		['?t=' + id, refusal.cookie, /Reconnectez-vous\s+en acceptant.*Bonjour à tous/s], ['?nouveau', refusal.cookie, /Reconnectez-vous/], ['?t=' + id, '', /Connectez-vous\s+pour écrire/]].map(async ([q, cookie, expected]) => {
		const r = await open(q, cookie);
		assert.deepEqual(r.errors, [], q);
		assert.match(r.text, expected, q);
	}));
});

test('Eternaltwin en panne : on lit toujours, et l\'erreur est claire', async t => {
	t.mock.method(console, 'error', () => { });
	const before = (await read(a)).threads.length;
	outage = true;
	later();
	assert.equal((await read(a)).threads.length, before);
	assert.match((await a.post('api/forum/thread', { title: 'Panne', text: 'x' })).error, /ne répond pas/);
	outage = false;
	const p = await s.player('perdu');
	fake.withoutForum.add('perdu');
	assert.match((await p.post('api/forum/thread', { title: 'Perdu', text: 'x' })).error, /reconnectez-vous.*Copiez/);
	assert.equal((await read(p)).noAccess, true, 'jeton oublié');
});

test('mise en forme : du Marktwin à l\'aller, du HTML au retour', () => {
	assert.equal(toMarktwin('**a** //b// snake_case :lol: [x]\n> cité\n> encore\n## Titre\nhttp://x.fr/a_b//c {fruit=0}'),
		'**a** _b_ snake\\_case \\:lol: \\[x]\n[quote]cité\nencore[/quote]\n**Titre**\nhttp://x.fr/a\\_b//c _' + toMarktwin('{fruit=0}').slice(1));
	assert.equal(fromHtml('<p>Un<br />\ndeux</p><ul><li>a</li><li>b</li></ul><blockquote><span class="mkt-quoteauthor">Bob</span>x</blockquote>'), 'Un\ndeux\n• a\n• b\n> Bob a écrit :\n> x');
	assert.equal(fromHtml('<a href="https://x.fr/?a=1&amp;b=2">ici</a> <a href="javascript:alert(1)">là</a> <span class="mkt-icon mkt-icon-hordes-smile"></span> <b>pas fermé'), 'ici (https://x.fr/?a=1&b=2) là :) **pas fermé**');
	assert.equal(fromHtml('&lt;b&gt; &amp;amp; &#233;&#xD800;<!-- <b> -->'), '<b> &amp; é');
});
