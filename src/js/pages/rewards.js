// Le bloc Récompenses de la fiche, et son détail dans une fenêtre
import { create } from './common.js';
import { fruitImage, num } from './text.js';
import { DFruit } from '../common/DFruit.js';
import { TITLES, points, total } from '../common/Rewards.js';

const THRESHOLD = DFruit.EXPLIMIT.at(-1);
const SHOWCASE = 12;

const images = j => j.fruits.filter(x => x.n >= THRESHOLD);
const score = j => total(j.titles, images(j).length);

function reward(j, [name, condition, parts, threshold], n) {
	const icon = create('i');
	icon.style.backgroundPosition = -32 * n + 'px 0';
	return create('span', { className: 'reward' + (j.titles.includes(name) ? '' : ' no'), title: `${name} : ${condition} (${Math.round(points(parts))} points)` }, icon, threshold);
}

// Le score et les icônes dans la fiche : un clic ouvre le détail
export function rewardsBlock(j) {
	const bar = create('i');
	bar.style.width = score(j) / 10 + '%';
	const dialog = detail(j);
	return [create('button', { type: 'button', className: 'open', title: 'Voir les récompenses', onclick: () => dialog.showModal() },
		create('span', { className: 'points' }, num(score(j)), create('small', { textContent: ' / 1 000 points' })), create('span', { className: 'gauge' }, bar),
		create('span', { className: 'rewardrow' }, ...TITLES.map((t, n) => reward(j, t, n)))), dialog];
}

function detail(j) {
	const showcase = [...j.fruits].sort((a, b) => b.n - a.n).slice(0, SHOWCASE), n = images(j).length;
	const dialog = create('dialog', { className: 'dialog', ariaLabel: 'Récompenses', onclick: e => e.target === dialog && dialog.close() });
	dialog.append(create('div', {},
		create('button', { type: 'button', className: 'close', textContent: '×', title: 'Fermer', ariaLabel: 'Fermer', onclick: () => dialog.close() }),
		create('h2', {}, 'Récompenses', create('small', { textContent: `(${num(score(j))} / 1 000 points)` })),
		create('ul', { className: 'rewardlist' }, ...TITLES.map(([name, condition, parts, , state]) => {
			const ok = j.titles.includes(name), [done, goal] = !ok && state?.(j) || [];
			return create('li', { className: ok ? 'ok' : '' }, create('b', { textContent: name }),
				create('small', { textContent: condition + (goal ? ` · ${num(done)} / ${num(goal)}` : '') }),
				create('i', { textContent: Math.round(points(parts)), title: 'Points' }));
		})),
		create('div', { className: 'images' }, ...showcase.map(x => create('img', { src: fruitImage(x.fruit), alt: '', className: x.n >= THRESHOLD ? '' : 'locked', title: `${num(Math.min(x.n, THRESHOLD))} / ${THRESHOLD}` })),
			create('span', {}, create('b', { textContent: 'Images de fruits' }), ` : ${n} / ${DFruit.MAX}, ${num(Math.round(points(n)))} points`))));
	return dialog;
}
