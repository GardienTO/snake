import { $, create, load, loginLink, message, post } from './common.js';
import { SMILEY_BAR, diceImage, esc, formatText, fruitImage, when } from './text.js';
import { Texts } from '../common/texts.js';
import { DFruit } from '../common/DFruit.js';
import { DICE } from '../common/dice.js';

// forum : liste des sujets ; forum?t=sujet&p=page : un sujet ; forum?nouveau : écrire un sujet
const q = new URLSearchParams(location.search);
const root = $('#forum');
const html = (tag, cls, content) => create(tag, { className: cls, innerHTML: content });
const link = (href, text, cls = '') => create('a', { href, className: cls, textContent: text });
const green = (text, href, action) => {
	const a = link(href, text, 'buttongreen');
	if (action) a.onclick = e => {
		e.preventDefault();
		action();
	};
	return a;
};
const quill = a => (a.prepend(create('img', { src: 'img/muxxu/fwrite.gif', alt: '' }), ' '), a);
const player = m => m.player ? link('joueur?id=' + m.player, m.pseudo) : m.pseudo;
const tryPost = async (action, body) => {
	try {
		return await post('api/forum/' + action, body);
	} catch (e) {
		alert(e.message);
	}
};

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

// Le même palier que les images de fruits du profil
const THRESHOLD = DFruit.EXPLIMIT.at(-1), POKARAN = DFruit.LIST.findIndex(f => f.rank === 0);
let myFruits = null;
const loadFruits = () => myFruits ??= fetch('api/page/fruits').then(r => r.json()).then(p => p.data._list.flatMap((n, f) => n >= THRESHOLD ? [f] : []));

// send({ title, text }) renvoie faux si le serveur a refusé
function editor({ name = null, title = null, text = '', button = 'Envoyer', mentions, send, cancel }) {
	const titleField = title !== null ? create('input', { className: 'field', value: title, maxLength: 60, required: true }) : null;
	const zone = create('textarea', { value: text, maxLength: 4000, required: true });
	const rendered = create('div');
	const preview = create('div', { className: 'fpreview' }, create('b', { textContent: 'Aperçu' }), rendered);
	const show = () => {
		preview.hidden = !zone.value.trim();
		rendered.innerHTML = formatText(zone.value.trim(), mentions, true);
	};
	zone.oninput = show;
	const write = (t, d, f, mode) => {
		zone.setRangeText(t, d, f, mode);
		zone.focus();
		show();
	};
	const insert = t => write(t, zone.selectionStart, zone.selectionEnd, 'end');
	const wrap = mark => {
		const d = zone.selectionStart, chosen = zone.value.slice(d, zone.selectionEnd) || 'texte';
		write(mark + chosen + mark, d, zone.selectionEnd, 'end');
		zone.setSelectionRange(d + mark.length, d + mark.length + chosen.length);
	};
	const quote = () => {
		const v = zone.value, d = v.lastIndexOf('\n', zone.selectionStart - 1) + 1, i = v.indexOf('\n', zone.selectionEnd), f = i < 0 ? v.length : i;
		write((v.slice(d, f) || 'texte').replace(/^/gm, '> '), d, f, 'end');
	};
	const tool = (content, title, action) => create('a', { href: '#', title, innerHTML: content, onclick: e => {
		e.preventDefault();
		action();
	} });
	const basket = create('div', { className: 'myfruits', hidden: true });
	const openBasket = async () => {
		basket.hidden = !basket.hidden;
		if (basket.hidden || basket.childElementCount) return;
		try {
			const l = await loadFruits();
			basket.replaceChildren(...l.length ? l.map(f => create('img', { src: fruitImage(f), alt: Texts[f].fruit, title: Texts[f].fruit, onclick: () => insert(`{fruit=${f}}`) }))
				: [`Aucune image de fruit : mangez ${THRESHOLD} fois le même fruit, toutes parties confondues, pour pouvoir le montrer ici.`]);
		} catch {
			myFruits = null;
			basket.textContent = 'Impossible de lire vos fruits.';
		}
	};
	const dice = create('div', { className: 'myfruits', hidden: true }, ...DICE.map(([code, , name]) => create('img', { src: diceImage(code), alt: name, title: `${name} : {${code}}`, onclick: () => insert(`{${code}}`) })));
	const bar = create('div', { className: 'formatbar' },
		tool('<b>G</b>', 'Gras : **texte**', () => wrap('**')), tool('<i>I</i>', 'Italique : //texte//', () => wrap('//')),
		tool('<u>S</u>', 'Souligné : __texte__', () => wrap('__')), tool('<s>B</s>', 'Barré : ~~texte~~', () => wrap('~~')),
		tool('<svg class="eye" viewBox="0 0 16 10"><path d="M1 5C3 2 5.4 .8 8 .8S13 2 15 5c-2 3-4.4 4.2-7 4.2S3 8 1 5z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="5" r="2.3" fill="currentColor"/></svg>',
			'Spoiler, caché tant qu\'on ne clique pas dessus : ||texte||', () => wrap('||')),
		tool('»', 'Citation : > au début de la ligne', quote),
		tool('<img src="img/jeux/des.gif" alt="Jeux de rôle">', 'Jeux de rôle : dés, lettres, pile ou face, cartes...', () => dice.hidden = !dice.hidden),
		tool(`<img src="${fruitImage(POKARAN)}" alt="Fruits">`, 'Mes images de fruits : en montrer une dans le message', openBasket), dice, basket);
	const smileys = create('div', { className: 'smileybar' }, ...SMILEY_BAR.map(([code, src]) => create('img', { src, alt: code, title: code, onclick: () => insert(code) })));
	const sending = create('button', { className: 'buttongreen', textContent: button });
	const footer = create('div', { className: 'fpfoot' }, sending, cancel ? tool('Annuler', '', cancel) : null);
	const row = (th, ...td) => create('tr', {}, create('th', { textContent: th }), create('td', {}, ...td));
	const f = create('form', {}, ...name ? [create('table', { className: 'forumreply' }, titleField && row('Titre', titleField), row(name, zone, bar, smileys, preview), row('', footer))]
		: [titleField && create('p', {}, titleField), zone, bar, smileys, preview, footer]);
	f.onsubmit = async e => {
		e.preventDefault();
		sending.disabled = true;
		if (!await send({ title: titleField?.value, text: zone.value })) sending.disabled = false;
	};
	f.zone = zone;
	show();
	return f;
}

function threadList(d) {
	const fresh = d.threads.some(s => s.fresh);
	root.append(header(), menu(
		fresh && { left: green('Tout est lu', '#', async () => await tryPost('read-all') && location.reload()) },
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

function postItem(m, i, d) {
	const star = m.moderation ? create('img', { src: 'img/muxxu/mode.gif', alt: '★', title: 'Modération' }) : m.admin ? create('img', { src: 'img/muxxu/admin.gif', alt: '★', title: 'Administration' }) : null;
	const content = html('div', 'contentforum', formatText(m.text, d.mentions));
	if (m.edited_at) content.append(create('p', { className: 'edited', textContent: 'Modifié ' + when(m.edited_at) }));
	const links = create('span', { className: 'postacts' });
	const li = create('li', { className: i % 2 ? 'even' : '', id: 'm' + m.id });
	if (m.editable) {
		const change = link('#', 'modifier'), removeLink = link('#', 'effacer');
		change.onclick = e => {
			e.preventDefault();
			if (content.querySelector('form')) return;
			const last = [...content.childNodes];
			const ed = editor({
				mentions: d.mentions, title: m.first ? d.thread.title : null, text: m.text, button: 'Enregistrer',
				send: async c => await tryPost('edit', { id: m.id, ...c }) && (location.reload(), true),
				cancel: () => content.replaceChildren(...last),
			});
			content.replaceChildren(ed);
			ed.zone.focus();
		};
		removeLink.onclick = async e => {
			e.preventDefault();
			const r = confirm('Effacer ce message ?') && await tryPost('erase', { id: m.id });
			if (r) r.rest ? location.reload() : location.href = 'forum';
		};
		links.append(change, ...m.deletable ? [' · ', removeLink] : []);
	}
	const photo = m.avatar ? create(m.player ? 'a' : 'span', { ...m.player && { href: 'joueur?id=' + m.player }, className: 'avatar40' }, create('span', { className: 'corneravatar40' }), create('img', { src: m.avatar, alt: '', width: 40, height: 40 })) : null;
	li.append(create('div', { className: 'msgcont' }, create('div', { className: 'separator' },
		create('div', { className: 'header' }, photo,
			create('div', { className: 'writername' },
				create('p', { className: 'name' }, star, star ? ' ' : null, player(m)),
				m.record ? create('p', { className: 'second', title: 'Meilleur score', textContent: Number(m.record).toLocaleString('fr-FR') + ' pts' }) : null),
			create('p', { className: 'date' }, m.created_at ? when(m.created_at) : '', links.childNodes.length ? create('br') : null, links.childNodes.length ? links : null)),
		content, create('div', { className: 'clear' }))));
	return li;
}

function threadPage(d) {
	const s = d.thread;
	document.title = s.title + ' - Forum de Snake';
	const url = p => `forum?t=${s.id}&p=${p}`;
	const toggle = (what, yes) => green(yes ? (what === 'close' ? 'Fermer' : 'Épingler') : what === 'close' ? 'Rouvrir' : 'Détacher', '#', async () => await tryPost(what, { id: s.id, yes }) && location.reload());
	const invite = s.id > 0 && invitation(d, s.id);
	const canReply = d.member && !invite && s.id > 0 && (!s.closed || d.admin && !d.section);
	const moderator = d.admin && s.id > 0;
	const nav = () => pager(d.page, d.pages, url) ?? '';
	const replyForm = canReply && editor({
		name: 'Votre réponse', mentions: d.mentions,
		send: async c => {
			const r = await tryPost('reply', { id: s.id, text: c.text });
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
		ul.append(postItem(m, i, d));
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
			const r = await tryPost('thread', c);
			if (r) location.href = 'forum?t=' + r.id;
			return !!r;
		},
	}));
}

const reveal = e => e.target.closest?.('.spoil')?.classList.add('on');
root.addEventListener('click', reveal);
root.addEventListener('keydown', e => e.key === 'Enter' && reveal(e));

try {
	const p = await load();
	if (q.has('nouveau')) newThread(p);
	else if (p.data.thread) threadPage(p.data);
	else threadList(p.data);
} catch (e) {
	message(e.message);
}
