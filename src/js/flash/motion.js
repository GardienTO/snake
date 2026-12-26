// Entre deux pas du jeu, l'écran montre chaque objet entre sa place d'avant et celle de maintenant

const NEAR = 48;

// Note la place des objets visibles et rend ceux qui ont bougé depuis le pas d'avant
export function track(root) {
	const l = [];
	root._step = (root._step ?? 0) + 1;
	visit(root, root._step, l);
	return l;
}
function visit(o, step, l) {
	if (!o.visible) return;
	const p = o._pose ||= { step: -1 };
	const follows = p.step === step - 1 && p.parent === o.parent;
	// Trop loin en un seul pas : l'objet a été déplacé, il n'a pas glissé
	const near = follows && Math.abs(o._x - p.x) + Math.abs(o._y - p.y) < NEAR;
	p.x0 = near ? p.x : o._x;
	p.y0 = near ? p.y : o._y;
	p.sx0 = follows && p.sx * o._sx > 0 ? p.sx : o._sx;
	p.sy0 = follows && p.sy * o._sy > 0 ? p.sy : o._sy;
	p.rot0 = follows && Math.abs(o._rot - p.rot) < 90 ? p.rot : o._rot;
	p.step = step;
	p.parent = o.parent;
	p.x = o._x;
	p.y = o._y;
	p.sx = o._sx;
	p.sy = o._sy;
	p.rot = o._rot;
	p.glides = !!o.glide?.track(follows);
	if (p.glides || p.x0 !== p.x || p.y0 !== p.y || p.sx0 !== p.sx || p.sy0 !== p.sy || p.rot0 !== p.rot) l.push(o);
	if (o.children) for (const e of o.children) visit(e, step, l);
}

// Une image posée sur les pixels y reste
const place = (a, b, k) => {
	const v = a + (b - a) * k;
	return Number.isInteger(a) && Number.isInteger(b) ? Math.round(v) : v;
};

// k va de 0 (le pas d'avant) à 1 (le pas actuel) ; le jeu retrouve ensuite ses objets tels qu'il les a laissés
export function between(objects, k, draw) {
	if (!objects.length) return draw();
	const back = objects.map(o => [o, o._x, o._y, o._sx, o._sy, o._rot, o._g]);
	for (const o of objects) {
		const p = o._pose;
		if (o._x === p.x && o._y === p.y) {
			o._x = place(p.x0, p.x, k);
			o._y = place(p.y0, p.y, k);
		}
		if (o._sx === p.sx) o._sx = p.sx0 + (p.sx - p.sx0) * k;
		if (o._sy === p.sy) o._sy = p.sy0 + (p.sy - p.sy0) * k;
		if (o._rot === p.rot) o._rot = p.rot0 + (p.rot - p.rot0) * k;
		if (p.glides) o._g = o.glide.drawAt(k);
	}
	try {
		draw();
	} finally {
		for (const [o, x, y, sx, sy, rot, g] of back) {
			o._x = x;
			o._y = y;
			o._sx = sx;
			o._sy = sy;
			o._rot = rot;
			o._g = g;
		}
	}
}
