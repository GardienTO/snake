// Événements, scène et services du navigateur (« host » est rempli par la page, vide dans Node)

export const Event = {
	ENTER_FRAME: 'enterFrame', COMPLETE: 'complete', INIT: 'init', DEACTIVATE: 'deactivate', CHANGE: 'change', MOUSE_LEAVE: 'mouseLeave',
	ADDED_TO_STAGE: 'addedToStage', REMOVED_FROM_STAGE: 'removedFromStage',
};
export const MouseEvent = {
	CLICK: 'click', MOUSE_DOWN: 'mouseDown', MOUSE_UP: 'mouseUp', MOUSE_MOVE: 'mouseMove', MOUSE_WHEEL: 'mouseWheel',
	MOUSE_OVER: 'mouseOver', MOUSE_OUT: 'mouseOut', ROLL_OVER: 'rollOver', ROLL_OUT: 'rollOut',
};
export const KeyboardEvent = { KEY_DOWN: 'keyDown', KEY_UP: 'keyUp' };
export const IOErrorEvent = { IO_ERROR: 'ioError' };

export const host = {
	open(url, target) { },
	cursor(visible) { },
	copy(text) { },
	call(name, args) { },
	loadImage: null,
	readyImage: url => null,
	photos: [],
	// Jeu au doigt ; tap(x, y) : vrai si ce qui est touché ne doit pas guider le serpent
	touch: { on: false, guide: false, floating: false, angle: null, turn: 0, thrust: false },
	tap: () => false,
	hidden: false,
	smooth: false,
	read: name => null,
	write(name, text) { },
};

const PER_FRAME = new Set();

export const listener = Base => class extends Base {
	addEventListener(type, f) {
		if (!Object.hasOwn(this, 'listeners')) this.listeners = new Map();
		const l = this.listeners.get(type) || [];
		if (l.includes(f)) return;
		this.listeners.set(type, [...l, f]);
		if (type === Event.ENTER_FRAME) PER_FRAME.add(this);
	}
	removeEventListener(type, f) {
		const l = this.listeners?.get(type);
		if (!l) return;
		const r = l.filter(g => g !== f);
		this.listeners.set(type, r);
		if (type === Event.ENTER_FRAME && !r.length) PER_FRAME.delete(this);
	}
	hasEventListener(type) {
		return !!this.listeners?.get(type)?.length;
	}
	dispatchEvent(e) {
		e.target ??= this;
		for (const f of this.listeners?.get(e.type) || []) f(e);
		return true;
	}
};

// Écran quitté : le suivant part d'une scène vide
const RESETS = [() => PER_FRAME.clear(), () => host.photos = [], () => host.tap = () => false];
export const onReset = f => RESETS.push(f);
export const reset = () => RESETS.forEach(f => f());

export const nextFrame = () => {
	for (const o of [...PER_FRAME]) o.dispatchEvent({ type: Event.ENTER_FRAME, target: o });
};

export class StageFlash extends listener(Object) {
	constructor(w, h) {
		super();
		this.stageWidth = w;
		this.stageHeight = h;
		this.mouseX = w / 2;
		this.mouseY = h / 2;
		this.focus = null;
		this.quality = 'high';
	}
}

const SHARED = new Map();
export const SharedObject = {
	getLocal(name) {
		let so = SHARED.get(name);
		if (so) return so;
		let data = {};
		try {
			data = JSON.parse(host.read(name)) || {};
		} catch { }
		so = { data, flush: () => host.write(name, JSON.stringify(so.data)) };
		SHARED.set(name, so);
		return so;
	},
	reread(name) {
		const so = SHARED.get(name);
		if (!so) return;
		try {
			const data = JSON.parse(host.read(name)) || {};
			for (const k in so.data) delete so.data[k];
			Object.assign(so.data, data);
		} catch { }
	},
	saveAll() {
		for (const so of SHARED.values()) so.flush();
	},
};

export class URLRequest {
	constructor(url) {
		this.url = url;
	}
}
export class LoaderContext { }
export const GridFitType = { NONE: 'none', PIXEL: 'pixel', SUBPIXEL: 'subpixel' };
export const Mouse = { hide: () => host.cursor(false), show: () => host.cursor(true) };
export const System = { setClipboard: t => host.copy(t) };
export const ExternalInterface = { available: true, call: (name, ...args) => host.call(name, args) };
