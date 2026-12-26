// Messages du forum et commentaires des replays : la même présentation et le même éditeur
import { create, post } from './common.js';
import { SMILEY_BAR, diceImage, formatText, fruitImage, when } from './text.js';
import { Texts } from '../common/texts.js';
import { DFruit } from '../common/DFruit.js';
import { DICE } from '../common/dice.js';

export const html = (tag, cls, content) => create(tag, { className: cls, innerHTML: content });
export const link = (href, text, cls = '') => create('a', { href, className: cls, textContent: text });
export const action = (text, f) => {
	const a = link('#', text);
	a.onclick = e => {
		e.preventDefault();
		f();
	};
	return a;
};
export const player = m => m.player ? link('joueur?id=' + m.player, m.pseudo) : m.pseudo;
export const tryPost = async (url, body) => {
	try {
		return await post('api/' + url, body);
	} catch (e) {
		alert(e.message);
	}
};

// Le même palier que les images de fruits du profil
const THRESHOLD = DFruit.EXPLIMIT.at(-1), POKARAN = DFruit.LIST.findIndex(f => f.rank === 0);
let myFruits = null;
const loadFruits = () => myFruits ??= fetch('api/page/fruits').then(r => r.json()).then(p => p.data._list.flatMap((n, f) => n >= THRESHOLD ? [f] : []));

// send({ title, text }) renvoie faux si le serveur a refusé
export function editor({ name = null, title = null, text = '', max = 4000, button = 'Envoyer', mentions, send, cancel }) {
	const titleField = title !== null ? create('input', { className: 'field', value: title, maxLength: 60, required: true }) : null;
	const zone = create('textarea', { value: text, maxLength: max, required: true });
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

// Un message ; actions(contenu) donne ses liens, sous la date
export function postItem(m, i, mentions, actions = () => []) {
	const star = m.moderation ? create('img', { src: 'img/muxxu/mode.gif', alt: '★', title: 'Modération' }) : m.admin ? create('img', { src: 'img/muxxu/admin.gif', alt: '★', title: 'Administration' }) : null;
	const content = html('div', 'contentforum', formatText(m.text, mentions));
	if (m.edited_at) content.append(create('p', { className: 'edited', textContent: 'Modifié ' + when(m.edited_at) }));
	const links = create('span', { className: 'postacts' }, ...actions(content).flatMap((a, n) => n ? [' · ', a] : [a]));
	const li = create('li', { className: i % 2 ? 'even' : '', id: 'm' + m.id });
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

export function revealSpoilers(root) {
	const reveal = e => e.target.closest?.('.spoil')?.classList.add('on');
	root.addEventListener('click', reveal);
	root.addEventListener('keydown', e => e.key === 'Enter' && reveal(e));
}
