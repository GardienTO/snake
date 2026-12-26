import { $, create, screen } from './common.js';
import { ARENA } from './images.js';

const module = () => import('../arene/Main.js');
const p = await screen({
	width: 800, height: 420, images: ARENA, module, public: true,
	prepare: p => ({ mode: 'replay', dom: location.href, data: p.data }),
});
const l = p && (await module()).Main.replay;
if (l) {
	bar(l);
	const { showComments } = await import('./comments.js');
	showComments(p.data._id, p.me, p.comments);
}

function bar(l) {
	const PER_SECOND = 40;
	const time = n => `${Math.floor(n / PER_SECOND / 60)}:${String(Math.floor(n / PER_SECOND) % 60).padStart(2, '0')}`;
	const game = () => $('#game canvas')?.focus({ preventScroll: true });
	const act = f => () => {
		f();
		update();
		game();
	};
	const button = (textContent, title, f) => create('button', { type: 'button', textContent, title, onclick: act(f) });
	const seek = s => l.goTo((l.target ?? l.position) + s * PER_SECOND);
	const play = () => {
		if (l.results && l.target === null) {
			l.paused = false;
			l.goTo(0);
		} else l.toggle();
	};
	const playButton = button('', '', play);
	playButton.className = 'playpause';
	const clock = create('span', { className: 'time' });
	const slider = create('input', { type: 'range', min: 0, max: l.total, step: 1, value: 0, title: 'Aller à un moment du replay' });
	slider.setAttribute('aria-label', 'Moment du replay');
	let dragging = false;
	slider.oninput = () => {
		dragging = true;
		l.goTo(+slider.value);
		update();
	};
	slider.onchange = () => {
		dragging = false;
		game();
	};
	const speeds = [0, 1, 2, 3].map(v => button('×' + 2 ** v, `Vitesse ×${2 ** v}`, () => l.speed = v));

	function update() {
		const end = l.results && l.target === null;
		const n = l.target === null ? l.position : Math.min(l.target, l.total);
		if (!dragging) slider.value = n;
		slider.style.setProperty('--done', `${100 * n / (l.total || 1)}%`);
		clock.textContent = `${time(n)} / ${time(l.total)}`;
		playButton.textContent = end ? '↻' : l.paused ? '▶' : '❚❚';
		playButton.title = end ? 'Revoir depuis le début' : l.paused ? 'Lecture (espace)' : 'Pause (espace)';
		speeds.forEach((b, v) => b.className = v === l.speed ? 'current' : '');
		commands.className = l.target === null ? 'controls' : 'controls seeking';
	}
	const commands = create('div', { className: 'controls' },
		playButton, button('−10 s', 'Reculer de 10 secondes (←)', () => seek(-10)), slider, button('+10 s', 'Avancer de 10 secondes (→)', () => seek(10)), clock,
		create('span', { className: 'speeds' }, ...speeds), button('Résultats', 'Aller aux résultats', () => {
			l.paused = false;
			l.goTo(Infinity);
		}));
	$('#replay').prepend(commands);
	addEventListener('keydown', e => {
		if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target?.tagName)) return;
		const f = { ' ': play, ArrowLeft: () => seek(-10), ArrowRight: () => seek(10) }[e.key];
		if (!f) return;
		e.preventDefault();
		f();
		update();
	});
	update();
	setInterval(update, 100);
}
