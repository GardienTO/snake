import { $, create, load, loginLink, message } from './common.js';
import { esc, when } from './text.js';
import { action, editor, html, link, player, postItem, revealSpoilers, tryPost } from './posts.js';

// forum : liste des sujets ; forum?t=sujet&p=page : un sujet ; forum?nouveau : écrire un sujet
const q = new URLSearchParams(location.search);
const root = $('#forum');
const green = (text, href, action) => {
	const a = link(href, text, 'buttongreen');
	if (action) a.onclick = e => {
		e.preventDefault();
		action();
	};
	return a;
};
const quill = a => (a.prepend(create('img', { src: 'img/muxxu/fwrite.gif', alt: '' }), ' '), a);
const header = title => html('div', 'headforum', `<ul class="titlesforum"><li><a href="forum">Forums</a></li><li${title ? '' : ' class="last"'}><a href="forum">Snake</a></li>`
	+ (title ? `<li class="last">${esc(title)}</li>` : '') + '</ul><img src="img/muxxu/forum.jpg" class="gameforum" width="880" height="60" alt="">');
const menu = (...l) => create('ul', { className: 'menuforum' }, ...l.filter(Boolean).map(x => create('li', { className: x.left ? 'left' : '' }, x.left ?? x)));
// Rien si le joueur peut écrire ; sur le forum partagé, il doit aussi l'avoir permis à la connexion
const invitation = (d, threadPage = '') => d.member && !d.noAccess ? null
	: create('span', {}, link('auth/etwin?forum=' + threadPage, d.member ? 'Reconnectez-vous' : 'Connectez-vous'), d.member ? ' en acceptant l\'écriture sur le forum.' : ' pour écrire sur le forum.');
const shared = url => url ? create('p', { className: 'share' }, 'Forum partagé avec Eternaltwin · ', create('a', { href: url, target: '_blank', rel: 'noopener', textContent: 'voir sur le site d\'Eternaltwin' })) : '';

function pager(p, n, url) {
	if (n < 2) return null;
	const f = create('div', { className: 'fpages' }, 'Page ');
	let last = 0;
	for (let i = 1; i <= n; i++) {
		if (i > 3 && i <= n - 3 && Math.abs(i - p) > 1) continue;
		if (last) f.append(i > last + 1 ? ', ..., ' : ', ');
		f.append(i === p ? create('b', { textContent: i }) : link(url(i), i, 'fpg'));
		last = i;
	}
	return f;
}

function threadList(d) {
	const fresh = d.threads.some(s => s.fresh);
	root.append(header(), menu(
		fresh && { left: green('Tout est lu', '#', async () => await tryPost('forum/read-all') && location.reload()) },
		invitation(d) ?? quill(green('Nouveau sujet', 'forum?nouveau'))));
	const nav = () => pager(d.page, d.pages, p => 'forum?p=' + p) ?? '';
	const body = create('tbody');
	for (const s of d.threads) {
		const url = 'forum?t=' + s.id;
		const tr = create('tr', { className: s.sticky ? 'sticky' : s.fresh || !d.member ? 'treaded_false' : 'treaded_true' },
			create('td', { className: 'title' }, s.closed ? create('img', { src: 'img/muxxu/locked.gif', alt: 'Fermé' }) : null, ' ', link(url, s.title, 'title')),
			create('td', { className: 'msgcount' }, s.replies + ' ', s.fresh ? create('span', { className: 'fnew', textContent: '+' + s.fresh, title: 'Nouveaux messages' }) : null),
			create('td', { className: 'user' }, player(s)),
			create('td', { className: 'date', textContent: s.last_post_at ? `${s.last_pseudo}, ${when(s.last_post_at)}` : '' }));
		tr.onclick = e => {
			if (!e.target.closest('a')) location.href = url;
		};
		body.append(tr);
	}
	root.append(nav(), create('table', { className: 'nicetable' },
		html('thead', '', '<tr><th class="forummainth">Sujet</th><th class="forummesth">Rép.</th><th class="forumauthorth">Auteur</th><th class="forumdateth">Dernier message</th></tr>'), body), nav(), shared(d.section));
}

// « modifier » et « effacer », si le joueur en a le droit
const actionsOf = (m, d) => content => {
	if (!m.editable) return [];
	const change = action('modifier', () => {
		if (content.querySelector('form')) return;
		const last = [...content.childNodes];
		const ed = editor({
			mentions: d.mentions, title: m.first ? d.thread.title : null, text: m.text, button: 'Enregistrer',
			send: async c => await tryPost('forum/edit', { id: m.id, ...c }) && (location.reload(), true),
			cancel: () => content.replaceChildren(...last),
		});
		content.replaceChildren(ed);
		ed.zone.focus();
	});
	const erase = action('effacer', async () => {
		const r = confirm('Effacer ce message ?') && await tryPost('forum/erase', { id: m.id });
		if (r) r.rest ? location.reload() : location.href = 'forum';
	});
	return m.deletable ? [change, erase] : [change];
};

function threadPage(d) {
	const s = d.thread;
	document.title = s.title + ' - Forum de Snake';
	const url = p => `forum?t=${s.id}&p=${p}`;
	const toggle = (what, yes) => green(yes ? (what === 'close' ? 'Fermer' : 'Épingler') : what === 'close' ? 'Rouvrir' : 'Détacher', '#', async () => await tryPost('forum/' + what, { id: s.id, yes }) && location.reload());
	const invite = s.id > 0 && invitation(d, s.id);
	const canReply = d.member && !invite && s.id > 0 && (!s.closed || d.admin && !d.section);
	const moderator = d.admin && s.id > 0;
	const nav = () => pager(d.page, d.pages, url) ?? '';
	const replyForm = canReply && editor({
		name: 'Votre réponse', mentions: d.mentions,
		send: async c => {
			const r = await tryPost('forum/reply', { id: s.id, text: c.text });
			if (!r) return false;
			// Même adresse : il faut recharger pour voir le message
			if (r.page === d.page && Number(q.get('p')) === r.page) location.reload();
			else location.href = url(r.page);
			return true;
		},
	});
	const ul = create('ul', { className: 'msg' });
	let separator = false;
	d.messages.forEach((m, i) => {
		if (m.fresh && !separator && i) ul.append(create('p', { className: 'fsep', textContent: 'Nouveaux messages' }));
		separator ||= m.fresh;
		ul.append(postItem(m, i, d.mentions, actionsOf(m, d)));
	});
	root.append(header(s.title), menu(
		{ left: green('« Sujets', 'forum') },
		s.closed && create('span', {}, create('img', { src: 'img/muxxu/locked.gif', alt: '' }), ' Sujet fermé'),
		moderator && (!s.url || s.sticky) && toggle('pin', !s.sticky), moderator && !s.url && toggle('close', !s.closed),
		canReply ? quill(green('Répondre', '#', () => {
			replyForm.scrollIntoView({ block: 'center' });
			replyForm.zone.focus();
		})) : invite), nav(), ul, nav(), replyForm || '', shared(s.url));
	if (location.hash) $(`[id="${CSS.escape(location.hash.slice(1))}"]`)?.scrollIntoView();
}

function newThread(p) {
	root.append(header('Nouveau sujet'), menu({ left: green('« Sujets', 'forum') }));
	if (!p.me) return root.append(loginLink());
	const invite = invitation(p.data);
	if (invite) return root.append(create('p', {}, invite));
	root.append(editor({
		name: 'Message', title: '', cancel: () => location.href = 'forum',
		send: async c => {
			const r = await tryPost('forum/thread', c);
			if (r) location.href = 'forum?t=' + r.id;
			return !!r;
		},
	}));
}

revealSpoilers(root);
try {
	const p = await load();
	if (q.has('nouveau')) newThread(p);
	else if (p.data.thread) threadPage(p.data);
	else threadList(p.data);
} catch (e) {
	message(e.message);
}
