import { host } from '../flash/index.js';

// Au doigt : le premier posé guide le serpent, un autre (ou le bouton) le fait accélérer, une carte touchée est jouée

const { touch } = host;
const RADIUS = 48, DEAD_ZONE = 0.2, TAP_TIME = 250;
const others = new Set();
let guide = null, middle = null, tapped = null;
const isFinger = e => e.pointerType === 'touch';

// Joystick posé sous le doigt ; x, y : son centre dans la fenêtre, dx, dy : décalage du pouce
export const stick = { held: false, x: 0, y: 0, dx: 0, dy: 0, draw: () => { } };

export function press(e) {
	others.add(e.pointerId);
	touch.thrust = true;
}
export function release() {
	guide = middle = tapped = touch.angle = null;
	touch.guide = false;
	touch.turn = 0;
	others.clear();
	touch.thrust = stick.held = false;
	stick.draw();
}

function aim(e) {
	if (middle !== null) touch.turn = e.clientX < middle ? -1 : 1;
	if (!stick.held) return;
	const dx = e.clientX - stick.x, dy = e.clientY - stick.y, far = Math.hypot(dx, dy);
	touch.angle = far < RADIUS * DEAD_ZONE ? null : Math.atan2(dy, dx);
	if (touch.angle !== null) tapped = null;
	// Le pouce dépasse le bord : le joystick le suit
	const pull = Math.max(0, 1 - RADIUS / far) || 0;
	stick.x += dx * pull;
	stick.y += dy * pull;
	stick.dx = dx * (1 - pull);
	stick.dy = dy * (1 - pull);
	stick.draw();
}
function lead(e) {
	others.delete(e.pointerId);
	touch.thrust = others.size > 0;
	guide = e.pointerId;
	touch.guide = true;
}
export function holdStick(e) {
	lead(e);
	Object.assign(stick, { held: true, x: e.clientX, y: e.clientY });
	aim(e);
}
export function holdArrows(e) {
	const { left, width } = e.currentTarget.getBoundingClientRect();
	lead(e);
	middle = left + width / 2;
	aim(e);
}

// Ces trois fonctions disent si le pointeur tient lieu de souris
export function down(e, x, y) {
	touch.on = isFinger(e);
	if (!touch.on) return true;
	// Le joystick passe devant les cartes : le pouce posé ne joue la carte que s'il se relève aussitôt
	const waits = touch.floating && guide === null;
	if (!waits && host.tap(x, y)) return false;
	if (guide !== null) {
		press(e);
		return false;
	}
	if (waits) {
		holdStick(e);
		tapped = { x, y, time: e.timeStamp };
	} else lead(e);
	return true;
}
export function move(e) {
	if (!isFinger(e)) {
		touch.on = false;
		return true;
	}
	if (e.pointerId !== guide) return false;
	aim(e);
	return true;
}
export function up(e) {
	others.delete(e.pointerId);
	touch.thrust = others.size > 0;
	if (!isFinger(e)) return true;
	if (e.pointerId !== guide) return false;
	if (tapped && e.timeStamp - tapped.time < TAP_TIME) host.tap(tapped.x, tapped.y);
	guide = middle = tapped = touch.angle = null;
	touch.guide = stick.held = false;
	touch.turn = 0;
	stick.draw();
	return true;
}
