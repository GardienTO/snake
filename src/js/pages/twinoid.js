// L'ancien Snake de Twinoid : ses points à côté du pseudo, le détail dans une fenêtre. Sur sa page, l'icône est grisée tant qu'ils ne sont pas récupérés
import { create, post } from './common.js';
import { fruitImage, num } from './text.js';
import { DFruit } from '../common/DFruit.js';
import { TITLES } from '../common/Rewards.js';

const SHOWCASE = 12;
const logo = alt => create('img', { src: 'img/twinoid.png', alt });
const para = textContent => create('p', { textContent });

function card(t) {
	const stats = [['Fruits mangés', num(t.eaten)], ['Fruits découverts', `${t.discovered} / ${DFruit.MAX}`], ['Images de fruits', `${t.images.length} / ${DFruit.MAX}`],
		['Tournois gagnés', num(t.tournaments)], ['Tombolas gagnées', num(t.lotteries)]];
	// Sur Twinoid, seuls les fruits avaient une image : les autres gains étaient des titres
	const titles = TITLES.filter(([name]) => t.titles.includes(name)).map(([textContent, title]) => create('span', { textContent, title }));
	const images = t.images.slice(0, SHOWCASE).map(f => create('img', { src: fruitImage(f), alt: '' })), rest = t.images.length - images.length;
	return create('div', { className: 'oldstats' }, create('p', {}, create('b', { textContent: num(t.points) + ' points' }), t.name ? ` · compte Twinoid ${t.name}` : ''),
		create('table', {}, ...stats.map(([a, b]) => create('tr', {}, create('td', { textContent: a }), create('td', { textContent: b })))),
		titles.length ? create('div', { className: 'earned' }, ...titles) : null, images.length ? create('div', { className: 'earned' }, ...images, rest ? `+ ${rest}` : '') : null);
}

export function twinoidBadge(j) {
	let t = j.twinoid;
	if (!t && !j.me) return [];
	const body = create('div');
	const dialog = create('dialog', { className: 'dialog keepsake', ariaLabel: 'Ancien Snake', onclick: e => e.target === dialog && dialog.close() }, body);
	const show = (content, ...choice) => body.replaceChildren(create('h2', {}, logo(''), 'Ancien Snake', create('small', { textContent: '(Twinoid)' })), ...content,
		create('div', { className: 'choice' }, ...[...choice, ['Fermer', () => dialog.close()]].map(([textContent, onclick]) => create('button', { type: 'button', textContent, onclick }))));

	const request = async (action, run) => {
		show([para('Un instant…')]);
		try {
			run(await post(action));
			setBadge();
			if (t) showDetails();
			else dialog.close();
		} catch (e) {
			show([para(e.message), e.status === 409 ? create('p', {}, create('a', { href: j.link, target: '_blank', rel: 'noopener', textContent: 'Ouvrir mes réglages sur Eternaltwin' })) : ''], ['Réessayer', () => request(action, run)]);
		}
	};
	const importStats = () => request('api/twinoid', r => t = r.twinoid);
	const remove = () => show([para('Retirer vos stats de Twinoid de votre page ?')], ['Retirer', () => request('api/twinoid/remove', () => t = null)]);
	const showDetails = () => show([card(t), para('Statistiques de l\'ancien Snake de Twinoid, gardées par Eternaltwin : un souvenir, sans effet sur ce jeu.')],
		...j.me ? [['Relire', importStats], ['Retirer de ma page', remove]] : []);
	const invite = () => show([para('Vous jouiez déjà à Snake sur Twinoid ? Eternaltwin a gardé vos anciennes statistiques : montrez-les sur votre page, en souvenir (sans effet sur le jeu).')],
		['Récupérer mes stats', importStats]);

	const badge = create('button', { type: 'button', onclick: () => {
		if (t) showDetails();
		else invite();
		dialog.showModal();
	} });
	const setBadge = () => {
		badge.className = t ? 'twinoid' : 'twinoid empty';
		badge.title = t ? `Ancien Snake de Twinoid : ${num(t.points)} points` : 'Vous jouiez à Snake sur Twinoid ?';
		badge.replaceChildren(logo('Twinoid'), t ? num(t.points) : '');
	};
	setBadge();
	return [badge, dialog];
}
