// Commun à toutes les pages : joueur connecté, menu, connexion, écran de jeu
import { Texts } from '../common/texts.js';
import { Unsent } from '../common/Unsent.js';
import { showCrash } from './crash.js';
import { forget, leaving, navStart, pageData, scoped } from './nav.js';
import { readOptions } from './options.js';
import { showRewards } from './toast.js';

export const $ = s => document.querySelector(s);
export function create(tag, props = {}, ...children) {
	const e = Object.assign(document.createElement(tag), props);
	e.append(...children.filter(x => x != null));
	return e;
}
async function send(action, body = {}) {
	forget();
	const r = await fetch(action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Snake': '1' }, body: JSON.stringify(body) });
	const j = await r.json().catch(() => null);
	if (!r.ok) throw Object.assign(new Error(j?.error || 'Le serveur ne répond pas.'), { status: r.status });
	if (j?._rewards) showRewards(j._rewards);
	return j;
}
export const post = (action, body) => scoped(send(action, body));
async function ask(name, search) {
	const r = await fetch(`api/page/${name}${search}`);
	const j = await r.json().catch(() => null);
	if (!r.ok) throw new Error(j?.error || 'Le serveur ne répond pas.');
	if (j.me) sendUnsent(j.me.id);
	if (j.rewards) showRewards(j.rewards);
	return j;
}
navStart(ask);
export const load = () => scoped(pageData());

const OUTCOMES = { [-1]: 'n\'est pas enregistrée : le tournoi était déjà fini.', [-2]: 'n\'est pas enregistrée : le serveur n\'a pas pu la vérifier.' };
async function sendUnsent(player) {
	for (const game of Unsent.list(player)) {
		try {
			const { _err } = await send('arene/end', game);
			const text = `Votre partie de ${Number(game._score).toLocaleString('fr-FR')} points, restée en attente d'envoi, ${OUTCOMES[_err] ?? 'est maintenant enregistrée.'}`;
			$('#page').prepend(create('p', { className: 'announce', textContent: text }));
		} catch (e) {
			// Partie inconnue ou illisible : la renvoyer n'y changerait rien. Sinon, à la prochaine page
			if (![400, 404, 413].includes(e.status)) return;
		}
		Unsent.drop(player, game._id);
	}
}

// Barre rouge du haut : écrite par le serveur, tenue à jour ici
export function updateTokens(n, bonus) {
	const e = $('#mxtokens');
	if (e) e.textContent = n;
	if (!bonus) $('#mxbonus')?.remove?.();
}
export const tokens = () => Number($('#mxtokens')?.textContent ?? Infinity);
addEventListener('snake:_ut', e => {
	const n = $('#mxtokens');
	if (n) n.textContent = Number(n.textContent) + Number(e.detail[0]);
});
addEventListener('snake:_rewards', e => showRewards(e.detail));
addEventListener('click', async e => {
	if (!e.target.closest?.('[data-logout]')) return;
	e.preventDefault();
	await send('api/logout').catch(() => { });
	location.href = './/';
});

// Nombre d'exemplaires, dans la police du jeu : une case de copies.png par signe
const copies = n => create('span', { className: 'copies' }, ...['x', ...String(n)].map(c => {
	const e = create('i');
	e.style.backgroundPosition = -7 * (c === 'x' ? 10 : c) + 'px 0';
	return e;
}));
export function card(type, { missing = false, n: num = 1 } = {}) {
	const { name, desc } = Texts[type];
	const e = create('span', { className: 'card' + (missing ? ' missing' : ''), title: `${name}${num > 1 ? ` (x${num})` : ''} : ${desc.replace(/<[^>]+>/g, ' ')}` }, num > 1 ? copies(num) : null);
	e.style.backgroundPosition = `${-43 * (type % 14)}px ${-62 * Math.floor(type / 14)}px`;
	return e;
}

export const loginLink = () => create('a', { className: 'button', href: 'auth/etwin', textContent: 'Jouer avec Eternaltwin' });

export function message(text, extra) {
	const m = create('div', { className: 'message' }, create('p', { textContent: text }), extra), page = $('#page'), game = page.querySelector('#game');
	page.querySelector('.turn')?.remove();
	if (game) game.replaceWith(m);
	else page.replaceChildren(m);
}

export const turnHint = () => create('p', { className: 'turn', textContent: 'Tournez votre téléphone : le jeu sera plus grand.' });

// Ouvre un écran du jeu dans #game ; prepare(page) renvoie les données pour Main.main
export async function screen({ width, height, images, module, prepare, public: open = false }) {
	const game = $('#game'), signal = leaving();
	game.style.width = `min(100%, ${width}px)`;
	if (width === 800 && readOptions().large) game.className = 'big';
	game.style.aspectRatio = `${width} / ${height}`;
	const overlay = create('div', { className: 'veil', textContent: 'Chargement…' });
	const canvas = create('canvas');
	game.append(canvas, overlay);
	game.after(turnHint());
	// Code et images arrivent pendant que le serveur prépare la page
	const code = Promise.all([module(), import('./host.js')]);
	const ready = code.then(([, h]) => h.loadImages(images));
	ready.catch(() => { });
	try {
		const p = await load();
		if (!open && !p.me) return message('Connectez-vous pour jouer.', loginLink()), p;
		const [{ Main }, { start }] = await scoped(code);
		await scoped(ready);
		addEventListener('snake:error', e => {
			overlay.textContent = e.detail.message;
			setTimeout(() => overlay.textContent = '', 6000);
		}, { signal });
		addEventListener('snake:crash', e => showCrash(game, e.detail), { signal });
		await start({ signal, canvas, width, height, launch: () => Main.main({ time: p.now, ...prepare(p) }) });
		overlay.textContent = '';
		return p;
	} catch (e) {
		console.error(e);
		message(e.message);
	}
}
