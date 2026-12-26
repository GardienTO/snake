import { Event, KeyboardEvent, Lib } from '../flash/index.js';

const NOTHING = () => { };
const keys = [];

export const Keyb = {
	actions: [],

	init() {
		const s = Lib.current.stage;
		s.addEventListener(KeyboardEvent.KEY_DOWN, press);
		s.addEventListener(KeyboardEvent.KEY_UP, release);
		s.addEventListener(Event.DEACTIVATE, forget);
		Keyb.clean();
	},
	clean() {
		Keyb.actions = [];
		Keyb.pressCancel = NOTHING;
	},
	getKeyName(c) {
		if (c >= 65 && c <= 90) return String.fromCharCode(c + 32);
		if (c >= 48 && c <= 57) return String.fromCharCode(c);
		return { 13: 'enter', 16: 'shift', 17: 'control', 32: 'space' }[c] || '?';
	},
	isShift: () => !!keys[16],
	isUp: () => !!keys[38],
	isDown: () => !!keys[40],
	isLeft: () => !!keys[37],
	isRight: () => !!keys[39],
	isAction: () => !!keys[32],
};

function press(e) {
	keys[e.keyCode] = true;
	if (e.keyCode === 27) Keyb.pressCancel();
	else Keyb.actions[e.keyCode]?.();
}
function release(e) {
	keys[e.keyCode] = false;
}
function forget() {
	keys.length = 0;
}
