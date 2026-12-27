import { $, card, create, load, message, post } from './common.js';
import { refresh } from './nav.js';
import { fruitImage, num } from './text.js';
import { rewardsBlock } from './rewards.js';
import { twinoidBadge } from './twinoid.js';
import { Texts } from '../common/texts.js';
import { DFruit } from '../common/DFruit.js';
import { Data } from '../common/Data.js';
import { CardType } from '../common/CardType.js';
import { Lang } from '../common/Lang.js';

// L'image d'un fruit se gagne au dernier palier de l'encyclopédie
const threshold = DFruit.EXPLIMIT.at(-1);
const images = j => j.fruits.filter(x => x.n >= threshold).length;

const date = d => new Date(d).toLocaleDateString('fr-FR');
const title = (text, count) => create('h2', {}, text, count ? create('small', { textContent: `(${count})` }) : null);
const reload = f => f.then(refresh, e => alert(e.message));

async function sendAvatar(file) {
	// Pas d'adresse blob: ici, la politique de sécurité du site la refuse aux images
	const im = await createImageBitmap(file).catch(() => null);
	if (!im) return alert('Cette image ne peut pas être lue. Essayez un fichier PNG, JPEG, GIF ou WebP.');
	const c = create('canvas', { width: 110, height: 110 }), g = c.getContext('2d');
	const s = Math.min(im.width, im.height);
	g.imageSmoothingQuality = 'high';
	g.fillStyle = '#fff';
	g.fillRect(0, 0, 110, 110);
	g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 110, 110);
	await reload(post('api/avatar', { image: c.toDataURL('image/jpeg', 0.88) }));
}

function avatar(j) {
	const td = create('div', {}, create('img', { src: j.avatar, className: 'avatar110', alt: '' }));
	if (!j.me) return td;
	const file = create('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => file.files[0] && sendAvatar(file.files[0]) });
	const link = (textContent, f) => create('a', { href: '#', textContent, onclick: e => {
		e.preventDefault();
		f();
	} });
	td.append(create('p', { className: 'avatarlinks' }, link('Changer d\'avatar', () => file.click()),
		j.custom ? ' · ' : null, j.custom ? link('Retirer', () => confirm('Retirer votre avatar ?') && reload(post('api/avatar', { image: null }))) : null), file);
	return td;
}

function buttons(j, me) {
	if (j.me) return [create('a', { className: 'button', href: 'arene', textContent: 'Jouer' }), create('a', { className: 'button', href: 'reglages', textContent: 'Réglages' })];
	if (!me) return [];
	let friend = j.friend;
	const b = create('button');
	const update = () => b.textContent = friend ? 'Retirer de mes amis' : 'Ajouter à mes amis';
	update();
	b.onclick = async () => {
		try {
			await post('api/friend', { id: j.id, add: !friend });
			friend = !friend;
			update();
		} catch (e) {
			alert(e.message);
		}
	};
	return [b];
}

const points = t => Data.CARDS[t].mojo, rarity = t => 'CUR'.indexOf(Data.CARDS[t].freq);
// À égalité, même ordre que la bande de cartes de l'arène
const SORTS = {
	points: ['Points', (a, b) => points(b) - points(a) || b - a],
	rarity: ['Rareté', (a, b) => rarity(b) - rarity(a) || points(b) - points(a) || b - a],
};
// Le tri choisi reste en mémoire dans ce navigateur, pour les pages de tous les joueurs
function collection(j, me) {
	const key = 'snake:card-sort:' + (me?.id ?? 0);
	const owned = new Map(j.cards.map(c => [c.type, c.n]));
	const grid = create('div', { className: 'grid' }), choice = create('div', { className: 'sort' });
	const arrange = sort => {
		const l = Data.CARDS.map((_, t) => t).filter(t => t !== CardType.TRAINING).sort(SORTS[sort][1]);
		grid.replaceChildren(...l.map(t => card(t, { missing: !owned.has(t), n: owned.get(t) })));
		choice.replaceChildren('Trier par ', ...Object.entries(SORTS).map(([k, [name]]) => create('button', { type: 'button', textContent: name, className: k === sort ? 'current' : '', ariaPressed: String(k === sort),
			onclick: () => {
				arrange(k);
				try { localStorage.setItem(key, k); } catch { /* stockage refusé : le tri vaut pour cette page */ }
			} })));
	};
	let saved = null;
	try { saved = localStorage.getItem(key); } catch { /* stockage refusé */ }
	arrange(saved && Object.hasOwn(SORTS, saved) ? saved : 'points');
	return [title('Collection de cartes', `${owned.size} / ${j.totalCards}`), choice, grid];
}

function best(j) {
	const choice = create('div', { className: 'sort' }), list = create('div');
	const names = [...Lang.TIME_INTERVAL, 'Depuis toujours'];
	const show = n => {
		choice.replaceChildren(...names.map((textContent, i) => create('button', { type: 'button', textContent, className: i === n ? 'current' : '', ariaPressed: String(i === n), onclick: () => show(i) })));
		list.replaceChildren(j.best[n].length ? create('table', { className: 'list' }, ...j.best[n].map(p => create('tr', {},
			create('td', {}, create('b', { textContent: num(p.score) })), create('td', {}, ...p.hand.map(c => card(c))),
			create('td', { textContent: date(p.ended_at) }), create('td', {}, create('a', { href: 'replay?id=' + p.id, textContent: 'Revoir' })))))
			: create('p', { textContent: n === names.length - 1 ? 'Aucune partie terminée.' : 'Aucune partie terminée sur cette période.' }));
	};
	show(names.length - 1);
	return [title('Meilleures parties'), choice, list];
}

function profile(j, me) {
	const minutes = Math.floor(j.duration / 60000);
	const stats = [
		['Parties', num(j.games)], ['Temps de jeu', `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`], ['Fruits mangés', num(j.eaten)],
		['Fruits découverts', `${j.fruits.length} / ${j.totalFruits}`], ['Images de fruits', `${images(j)} / ${j.totalFruits}`], ['Cartes différentes', `${j.cards.length} / ${j.totalCards}`],
		['Cartes au total', num(j.cards.reduce((n, c) => n + c.n, 0))],
		['Quêtes', `${j.quests} / ${j.totalQuests}`], ['Tournois gagnés', j.tournaments], ['Tombolas gagnées', j.lotteries], ['Messages au forum', num(j.messages)],
	];
	const [badge, dialog] = twinoidBadge(j);
	return create('div', { className: 'profile' }, avatar(j),
		create('div', {}, create('h1', {}, j.pseudo, badge), dialog, create('p', { className: 'since', textContent: 'Joueur depuis le ' + date(j.created_at) }),
			create('table', { className: 'stats' }, ...stats.map(([a, b]) => create('tr', {}, create('td', { textContent: a }), create('td', { textContent: b }))))),
		create('div', {}, title('Récompenses'), ...rewardsBlock(j)),
		create('div', {}, title('Record'), create('p', { className: 'record', textContent: num(j.record) }), create('p', { textContent: j.place ? `${j.place === 1 ? '1re' : j.place + 'e'} place` : 'Pas encore classé' }),
			title('Amis'), j.friends.length ? create('div', { className: 'friends' }, ...j.friends.map(a => create('a', { href: 'joueur?id=' + a.id, title: a.pseudo }, create('img', { src: a.avatar, alt: a.pseudo })))) : create('p', { textContent: 'Aucun ami.' }),
			...buttons(j, me)));
}

try {
	const { data: j, me } = await load();
	document.title = j.pseudo + ' - Snake';
	// Essai est offerte à tous : elle ne fait pas partie de la collection
	j.cards = j.cards.filter(c => c.type !== CardType.TRAINING);
	j.totalCards--;
	const f = $('#profile');
	f.append(profile(j, me), ...best(j), ...collection(j, me));
	const order = DFruit.LIST.map((_, x) => x).sort((a, b) => DFruit.LIST[a].rank - DFruit.LIST[b].rank);
	const eaten = new Map(j.fruits.map(x => [x.fruit, x.n]));
	f.append(title('Images de fruits', `${images(j)} / ${j.totalFruits}`),
		create('p', { className: 'rule', textContent: `On gagne l'image d'un fruit quand on l'a mangé ${threshold} fois, toutes parties confondues.` }),
		create('div', { className: 'grid fruits' }, ...order.map(x => {
			const n = eaten.get(x) ?? 0, seen = n >= threshold;
			return create('span', { className: seen ? '' : 'unknown', title: `no.${DFruit.LIST[x].rank + 1} : ${seen ? Texts[x]?.fruit ?? '' : 'image à gagner'}` },
				create('img', { loading: 'lazy', src: fruitImage(x), alt: '' }), n ? '×' + num(n) : '?');
		})));
} catch (e) {
	message(e.message);
}
