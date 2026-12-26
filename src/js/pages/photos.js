import { BitmapData, host } from '../flash/index.js';
import { blit } from '../flash/pixels.js';
import { Screen } from '../pix/index.js';

// Le jeu est dessiné en demi-taille : un avatar n'y a que 20 ou 31 pixels de côté.
// On le redessine en haute définition sur une toile posée par-dessus, seulement là où l'écran montre bien ses pixels :
// ce qui passe devant (cadre, fruits, fondus) reste visible.

const K = 4;
const GAP = 3;

function place(bitmap) {
	for (let o = bitmap; ; o = o.parent) {
		if (!o.visible) return null;
		if (!o.parent) return o === Screen.me?.trg ? bitmap.globalMatrix() : null;
	}
}

// Rectangles des pixels de l'écran qui montrent l'image, ou null
export function pieces(photo, screen) {
	const bitmap = photo.ref.deref(), m = bitmap && place(bitmap);
	if (!m || m.b || m.c || m.a <= 0 || m.d <= 0) return null;
	const b = bitmap.bitmapData;
	const x = Math.floor(m.tx), y = Math.floor(m.ty), w = Math.ceil(m.tx + b.width * m.a) - x, h = Math.ceil(m.ty + b.height * m.d) - y;
	const key = [m.a, m.d, m.tx, m.ty].join();
	if (photo.key !== key) {
		photo.key = key;
		photo.small = new BitmapData(w, h, true, 0);
		const mm = m.clone();
		mm.translate(-x, -y);
		blit(photo.small, null, b, 0, 0, b.width, b.height, mm, null, 'normal');
	}
	const p = photo.small.px, e = screen.px, l = [];
	for (let j = Math.max(0, -y); j < h && y + j < screen.height; j++) {
		let start = -1;
		for (let i = Math.max(0, -x); i <= w; i++) {
			let same = i < w && x + i < screen.width;
			if (same) {
				const a = (j * w + i) * 4, c = ((y + j) * screen.width + x + i) * 4;
				same = p[a + 3] === 255 && Math.abs(p[a] - e[c]) <= GAP && Math.abs(p[a + 1] - e[c + 1]) <= GAP && Math.abs(p[a + 2] - e[c + 2]) <= GAP;
			}
			if (same && start < 0) start = i;
			if (!same && start >= 0) {
				l.push([x + start, y + j, i - start]);
				start = -1;
			}
		}
	}
	return l.length ? { l, x: m.tx, y: m.ty, w: b.width * m.a, h: b.height * m.d } : null;
}

export function createPhotos(canvas, screen) {
	let layer = null, g = null, before = '';
	return () => {
		if (!host.photos.length) return;
		const views = [];
		host.photos = host.photos.filter(p => p.ref.deref());
		for (const photo of host.photos) {
			const v = pieces(photo, screen);
			if (v) views.push([photo, v]);
		}
		const state = views.map(([p, v]) => p.source.src + p.key + v.l.join()).join();
		if (state === before) return;
		before = state;
		if (!layer) {
			layer = document.createElement('canvas');
			layer.className = 'photos';
			layer.width = screen.width * K;
			layer.height = screen.height * K;
			canvas.after(layer);
			g = layer.getContext('2d');
			g.imageSmoothingQuality = 'high';
		}
		g.clearRect(0, 0, layer.width, layer.height);
		for (const [photo, v] of views) {
			g.save();
			g.beginPath();
			for (const [x, y, n] of v.l) g.rect(x * K, y * K, n * K, K);
			g.clip();
			g.drawImage(photo.source, v.x * K, v.y * K, v.w * K, v.h * K);
			g.restore();
		}
	};
}
