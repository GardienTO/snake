import { $, create } from './common.js';
import { leaving } from './nav.js';
import { readOptions, saveOptions } from './options.js';

const KEYS = [65, 90, 69, 82, 84, 89];
const RESERVED = { 80: 'P met le jeu en pause.' };
const CONTROLS = [
	['Souris', 'le serpent suit le pointeur, clic gauche pour accélérer'],
	['Clavier A', 'les flèches choisissent la direction, espace pour accélérer'],
	['Clavier B', 'gauche et droite font pivoter le serpent, haut pour accélérer'],
];
const DEFAULTS = { controlType: 0, controlRepeat: 0, keys: undefined, gore: true, stains: undefined, shakes: undefined, flashes: undefined, large: undefined, smooth: undefined, replaySpeed: undefined };

const state = create('b', { className: 'saved' });
state.setAttribute('role', 'status');
let delay;
function keep(extra) {
	const ok = saveOptions(extra);
	state.textContent = ok ? 'Enregistré !' : 'Ce navigateur refuse d\'enregistrer les réglages.';
	clearTimeout(delay);
	if (ok) delay = setTimeout(() => state.textContent = '', 2000);
}

const note = t => create('small', { textContent: ` (${t})` });
const line = (...l) => create('li', {}, create('label', {}, ...l));
const checkbox = (text, help, checkbox, change) => {
	const c = create('input', { type: 'checkbox', checked: checkbox });
	c.onchange = () => change(c.checked);
	return line(c, create('span', {}, text, note(help)));
};

function keys() {
	const zone = create('div', { className: 'keypick' }), help = create('small', { textContent: 'Cliquez sur une touche, puis appuyez sur la lettre ou le chiffre voulu.' });
	let wait = -1;
	const codes = () => readOptions().keys ?? KEYS;
	const display = () => zone.replaceChildren(...codes().map((c, i) => create('button', {
		type: 'button', className: i === wait ? 'current' : '', textContent: i === wait ? '…' : String.fromCharCode(c), title: `Touche de la carte ${i + 1}`,
		onclick: () => {
			wait = wait === i ? -1 : i;
			display();
		},
	})));
	addEventListener('keydown', e => {
		if (wait < 0 || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
		e.preventDefault();
		const c = e.keyCode;
		if (c !== 27) {
			if (!(c >= 65 && c <= 90 || c >= 48 && c <= 57)) return void (help.textContent = 'Choisissez une lettre ou un chiffre.');
			if (RESERVED[c]) return void (help.textContent = RESERVED[c]);
			const l = [...codes()], other = l.indexOf(c);
			if (other >= 0) l[other] = l[wait];
			l[wait] = c;
			keep({ keys: l });
		}
		help.textContent = '';
		wait = -1;
		display();
	}, { signal: leaving() });
	display();
	return create('li', {}, create('div', {}, 'Touches des cartes', note('de la 1re à la 6e carte à déclencher'), zone, help));
}

const page = create('div');
function draw() {
	const o = readOptions();
	const speed = create('select', {}, ...[0, 1, 2, 3].map(v => create('option', { value: v, textContent: '×' + 2 ** v, selected: v === (o.replaySpeed ?? 0) })));
	speed.onchange = () => keep({ replaySpeed: +speed.value });
	const blood = create('select', {}, ...['Rouge', 'Taches claires', 'Aucun'].map((t, i) => create('option', { value: i, textContent: t, selected: i === (o.stains === false ? 2 : o.gore === false ? 1 : 0) })));
	blood.onchange = () => keep({ gore: blood.value !== '1', stains: blood.value === '2' ? false : undefined });
	page.replaceChildren(
		create('h2', { textContent: 'Contrôles' }),
		create('ul', {},
			...CONTROLS.map(([name, help], i) => {
				const r = create('input', { type: 'radio', name: 'control', checked: (o.controlType ?? 0) === i });
				r.onchange = () => keep({ controlType: i, gore: readOptions().gore ?? true });
				return line(r, create('span', {}, name, note(help)));
			}),
			checkbox('Demander le mode avant chaque partie', 'la question s\'arrête toute seule après 8 fois le même choix', (o.controlRepeat ?? 0) < 8, v => keep({ controlRepeat: v ? 0 : 8 })),
			keys()),
		create('h2', { textContent: 'Affichage' }),
		create('ul', {},
			checkbox('Grand écran de jeu', 'jusqu\'à 1,5 fois plus grand, selon la place : arène, tournoi et replays', !!o.large, v => keep({ large: v })),
			checkbox('Mouvements fluides', 'à décocher si votre ordinateur chauffe', o.smooth ?? true, v => keep({ smooth: v })),
			line(create('span', {}, 'Sang', note('« Aucun » enlève toutes les gouttes et les taches au sol')), blood),
			checkbox('Secousses de l\'écran', 'quand le serpent se cogne, par exemple', o.shakes ?? true, v => keep({ shakes: v })),
			checkbox('Flashs sur tout l\'écran', 'à décocher si les éclairs vous gênent les yeux', o.flashes ?? true, v => keep({ flashes: v }))),
		create('h2', { textContent: 'Replays' }),
		create('ul', {}, line(create('span', { textContent: 'Vitesse au lancement' }), speed)));
}
draw();

$('#settings').append(
	create('h1', { textContent: 'Réglages' }),
	create('p', {}, 'Ces réglages sont gardés dans ce navigateur. Ils comptent dès la prochaine partie.'),
	page,
	create('p', { className: 'settingsfoot' }, create('button', { type: 'button', textContent: 'Tout remettre par défaut', onclick: () => {
		keep(DEFAULTS);
		draw();
	} }), ' ', state));
