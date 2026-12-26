// Bandeau « Récompense débloquée ! » en haut de la page, un à la fois
import { TITLES } from '../common/Rewards.js';

const SHOWN = 5500;
let last = Promise.resolve();

function show(name) {
	const icon = document.createElement('i'), text = document.createElement('span'), title = document.createElement('b');
	icon.style.backgroundPosition = -32 * TITLES.findIndex(t => t[0] === name) + 'px 0';
	title.textContent = 'Récompense débloquée !';
	text.append(title, name);
	const toast = Object.assign(document.createElement('a'), { className: 'toast', href: document.querySelector('.prevuser a')?.href ?? '', target: '_blank', title: 'Voir ma page' });
	toast.setAttribute('role', 'status');
	toast.append(icon, text);
	document.body.append(toast);
	return new Promise(ok => setTimeout(() => {
		toast.remove();
		ok();
	}, SHOWN));
}

export function showRewards(names) {
	for (const n of names) last = last.then(() => show(n));
}
