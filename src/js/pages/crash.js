// Le jeu s'est arrêté sur une erreur : un message sous l'écran, avec les détails à copier
import { create } from './common.js';

let shown = null;
export function showCrash(game, e) {
	if (shown === game) return;
	shown = game;
	const details = [`Snake, ${location.pathname}${location.search}, ${new Date().toISOString()}`, navigator.userAgent, e?.stack || String(e)].join('\n');
	const text = create('textarea', { readOnly: true, value: details, rows: 6, hidden: true });
	const button = (textContent, onclick) => create('button', { type: 'button', textContent, onclick });
	const see = button('Voir les détails', () => {
		text.hidden = !text.hidden;
		see.textContent = text.hidden ? 'Voir les détails' : 'Cacher les détails';
	});
	const copy = button('Copier les détails', async () => {
		try {
			await navigator.clipboard.writeText(details);
			copy.textContent = 'Copié';
		} catch {
			text.hidden = false;
			text.select();
		}
	});
	const box = create('div', { className: 'crash' },
		create('p', {}, create('b', { textContent: 'Le jeu a rencontré une erreur.' }), ' S\'il ne répond plus, rechargez la page. Vous pouvez envoyer les détails à un administrateur.'),
		see, copy, button('Fermer', () => box.remove()), text);
	game.after(box);
}
