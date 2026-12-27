import { Bitmap, Lib, Shape, Sprite } from './display.js';
import { TextField } from './text.js';
import { Point } from './geom.js';
import { MouseEvent, onReset } from './system.js';

// Événements de souris : la scène d'abord, puis l'objet visé et ses parents

const inside = (o, r, p) => {
	const q = o.globalToLocal(p);
	return q.x >= r.x && q.y >= r.y && q.x < r.right && q.y < r.bottom;
};

function target(o, p) {
	if (!o.visible) return null;
	if (o instanceof Sprite) {
		if (o.mouseChildren) for (let i = o.children.length - 1; i >= 0; i--) {
			const v = target(o.children[i], p);
			if (v) return v.mouseEnabled === undefined ? o.mouseEnabled ? o : null : v;
		}
		return o.mouseEnabled && inside(o, Shape.prototype.localBounds.call(o), p) ? o : null;
	}
	return (o instanceof Bitmap || o instanceof TextField) && inside(o, o.localBounds(), p) ? o : null;
}
const lineage = o => {
	const l = [];
	for (; o; o = o.parent) l.push(o);
	return l;
};

let hovered = [];
onReset(() => hovered = []);

export function mouse(type) {
	const scene = Lib.current.stage;
	const l = lineage(target(Lib.current, new Point(scene.mouseX, scene.mouseY)));
	for (const o of hovered) if (!l.includes(o)) o.dispatchEvent({ type: MouseEvent.MOUSE_OUT, target: o });
	for (const o of l) if (!hovered.includes(o)) o.dispatchEvent({ type: MouseEvent.MOUSE_OVER, target: o });
	hovered = l;
	for (const o of l) o.dispatchEvent({ type, target: l[0] });
	scene.dispatchEvent({ type, target: l[0] ?? scene });
	return l.some(o => o.hasEventListener(MouseEvent.CLICK));
}
