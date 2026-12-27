import { host } from '../flash/index.js';
import { ControlType } from '../common/Protocol.js';
import { create, turnHint } from './common.js';
import { holdArrows, holdStick, press, release, stick } from './touch.js';

const PAUSE_KEY = 80;

function createStick() {
	const thumb = create('i'), base = create('div', { className: 'stick' }, thumb);
	stick.draw = () => {
		const { held, x, y, dx, dy } = stick;
		base.classList.toggle('held', held);
		if (held) base.classList.add('used');
		base.style.left = held ? `${x}px` : '';
		base.style.top = held ? `${y}px` : '';
		thumb.style.transform = held ? `translate(${dx}px, ${dy}px)` : '';
	};
	return create('div', { className: 'steer', onpointerdown: holdStick }, base);
}
const createArrows = () => create('div', { className: 'steer arrows', onpointerdown: holdArrows }, create('b', { textContent: '◀' }), create('b', { textContent: '▶' }));

// Pendant une partie commencée au doigt, le jeu prend tout l'écran, avec ses commandes à côté
export function bindPad(canvas, send, signal) {
	let parts = [];
	addEventListener('snake:_play', ({ detail: [{ shown: playing, control, free, canPause }] }) => {
		for (const p of parts) p.remove();
		parts = [];
		stick.draw = () => { };
		release();
		const game = canvas.parentNode, shown = playing && host.touch.on;
		host.touch.floating = shown && control === ControlType.CT_ORTHO;
		game.classList.toggle('play', shown);
		game.classList.toggle('free', shown && free);
		game.classList.toggle('stuck', shown && control === ControlType.CT_ORTHO);
		game.classList.toggle('pointed', shown && control === ControlType.CT_STANDARD);
		if (!shown) return;
		const pause = create('button', { type: 'button', textContent: 'Pause', hidden: !canPause });
		pause.onclick = () => {
			release();
			send('keyDown', { keyCode: PAUSE_KEY });
			send('keyUp', { keyCode: PAUSE_KEY });
		};
		const thrust = create('button', { type: 'button', className: 'thrust', textContent: 'Accélérer', onpointerdown: press });
		parts = [create('div', { className: 'pad' }, pause, thrust), turnHint()];
		if (control === ControlType.CT_ORTHO) parts.push(createStick());
		if (control === ControlType.CT_STANDARD) parts.push(createArrows());
		for (const p of parts) p.oncontextmenu = e => e.preventDefault();
		game.append(...parts);
	}, { signal });
}
