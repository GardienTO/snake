import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadImages, report } from '../server/game/engine.mjs';
import { Main } from '../src/js/arene/Main.js';
import { CardType } from '../src/js/common/CardType.js';
import { Bitmap, BitmapData, SharedObject, Sprite, between, host, nextFrame, track } from '../src/js/flash/index.js';
import { pieces } from '../src/js/pages/photos.js';
import { Screen } from '../src/js/pix/index.js';
import { bot } from './helpers.mjs';

loadImages();

test('un replay va partout, revient en arrière et finit à vitesse normale', async () => {
	const hand = ['MAGIC_POWDER', 'ANKH', 'SCISSOR'].map(n => CardType[n]);
	const r = await bot(1003, hand);
	// Les réglages du joueur ne changent rien à la partie
	Object.assign(SharedObject.getLocal('snake').data, { shakes: false, flashes: false, keys: [49, 50, 51, 52, 53, 54], replaySpeed: 1 });
	Main.main({ mode: 'replay', data: { _id: 1, _hand: hand, _sid: 1003, _v: 2, _rec: r.rec, _player: { _name: 'Alice', _avatar: '' }, _score: r.report.score, _dateString: '26/12/2026' } });
	const l = Main.replay;
	assert.equal(l.speed, 1, 'vitesse choisie dans les réglages');
	l.speed = 0;
	const find = n => {
		l.goTo(n);
		for (let i = 0; l.target !== null; i++) {
			assert.ok(i < 5000, 'recherche sans fin');
			nextFrame();
		}
	};
	const state = () => JSON.stringify([l.game.score, l.game.fruits.length, l.game.snake.x, l.game.snake.y, l.game.snake.length]);
	const tiers = Math.round(l.total / 3);
	find(tiers);
	assert.equal(l.position, tiers);
	const before = state();
	const cards = () => l.game.cards.map(c => [c.active, c.coef, c.gfx.face.x, c.gfx.face.scaleX, c.sprite.x, c.sprite.y]);
	const places = cards();
	for (const [active, coef] of places) assert.equal(coef, active ? 1 : 0, 'cartes déjà en place');
	find(tiers * 2);
	assert.equal(l.position, tiers * 2);
	find(tiers);
	assert.equal(state(), before, 'même image, même partie');
	assert.deepEqual(cards(), places);
	l.toggle();
	for (let i = 0; i < 20; i++) nextFrame();
	assert.deepEqual(cards(), places, 'elles ne bougent plus');
	l.toggle();

	l.toggle();
	for (let i = 0; i < 10; i++) nextFrame();
	assert.equal(l.position, tiers, 'pause');
	l.toggle();
	nextFrame();
	assert.equal(l.position, tiers + 1);

	l.speed = 3;
	for (let i = 0; !l.results; i++) {
		assert.ok(i < 5000);
		nextFrame();
	}
	assert.equal(l.speed, 0, 'résultats à vitesse normale');
	assert.deepEqual(report(l.game), r.report);
	find(0);
	assert.equal(l.position, 0);
	assert.equal(l.results, false);
	assert.equal(l.speed, 3, 'la vitesse d\'avant les résultats revient');
	find(Infinity);
	assert.equal(l.results, true);
	assert.equal(l.speed, 0);
	l.speed = 0;
	find(tiers);
	assert.equal(l.speed, 0, '×1 choisi pendant les résultats : on le garde');
	find(Infinity);
	assert.deepEqual(report(l.game), r.report);
});

test('un saut dans le replay ne fait pas clignoter l\'écran', async () => {
	const hand = ['ANKH', 'SCISSOR'].map(n => CardType[n]), r = await bot(1003, hand);
	Object.assign(SharedObject.getLocal('snake').data, { shakes: true, flashes: true, replaySpeed: 0 });
	Main.main({ mode: 'replay', data: { _id: 1, _hand: hand, _sid: 1003, _v: 2, _rec: r.rec, _player: { _name: 'Alice', _avatar: '' }, _score: r.report.score, _dateString: '26/12/2026' } });
	const l = Main.replay;
	const brightness = () => {
		const { px } = Screen.me.bitmapData;
		let n = 0;
		for (let i = 0; i < px.length; i += 4) n += px[i] + px[i + 1] + px[i + 2];
		return n / px.length * 4 / 3;
	};
	const goTo = n => {
		l.goTo(n);
		let max = 0;
		do {
			nextFrame();
			max = Math.max(max, brightness());
			if (l.target !== null) assert.deepEqual([Screen.me.x, Screen.me.y], [0, 0], 'l\'image gardée ne tremble pas');
		} while (l.target !== null);
		return max;
	};
	for (let i = 0; i < 60; i++) nextFrame();
	const uncommon = brightness();
	for (const part of [0.3, 0.95, 0.5, 1, 0.1, 0.99, 0.9, 0.2]) {
		const view = goTo(Math.round(l.total * part));
		assert.ok(view < uncommon + 40, `saut à ${part} : clarté ${Math.round(view)} au lieu de ${Math.round(uncommon)}`);
	}
	// Juste après un flash du jeu, qui dure encore
	goTo(0);
	l.game.willDraw = false;
	while (!l.game.effects.some(e => e.matrix && e.coef > 0.5) && !l.results) l.step();
	if (!l.results) {
		const flash = l.position;
		goTo(0);
		assert.ok(goTo(flash) < uncommon + 40);
		nextFrame();
		assert.ok(brightness() < uncommon + 40, 'le flash ne revient pas après le saut');
	}
});

test('l\'avatar net ne couvre pas ce qui passe devant lui', () => {
	const scene = new Sprite(), b = new BitmapData(110, 110, true, 0xFF336699);
	const im = new Bitmap(b);
	im.x = 10;
	im.y = 5;
	im.width = im.height = 20;
	scene.addChild(im);
	const frame = new Sprite();
	frame.graphics.beginFill(0xFFFFFF);
	frame.graphics.drawRect(10, 5, 20, 2);
	scene.addChild(frame);
	const screen = new Screen(scene, 100, 60, 1);
	screen.update();
	const v = pieces({ ref: new WeakRef(im) }, screen.bitmapData);
	assert.equal(v.l.length, 18);
	assert.deepEqual(v.l[0], [10, 7, 20]);
	im.visible = false;
	assert.equal(pieces({ ref: new WeakRef(im) }, screen.bitmapData), null);
});

test('l\'avatar reste net pendant qu\'on rembobine', async () => {
	const w = 110, data = new Uint8ClampedArray(w * w * 4);
	for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : (i * 7919) % 251;
	const im = { width: w, height: w, data, source: { src: 'avatar/1' } };
	host.photos = [];
	host.loadImage = async () => im;
	const hand = [CardType.SCISSOR], r = await bot(5, hand);
	Main.main({ mode: 'replay', data: { _id: 1, _hand: hand, _sid: 5, _v: 2, _rec: r.rec, _player: { _name: 'Alice', _avatar: 'avatar/1' }, _score: r.report.score, _dateString: '26/12/2026' } });
	const l = Main.replay;
	await new Promise(ok => setImmediate(ok));
	host.readyImage = () => im;
	const pixels = () => host.photos.reduce((n, p) => n + (pieces(p, Screen.me.bitmapData)?.l.reduce((s, [, , k]) => s + k, 0) ?? 0), 0);
	for (let i = 0; i < 5; i++) nextFrame();
	const net = pixels();
	assert.ok(net > 900, `avatar net au départ (${net} pixels sur 961)`);
	l.goTo(l.total * 0.9);
	for (let i = 0; i < 60; i++) {
		if (i >= 10) l.goTo(l.total * 0.9 - i * 3);
		nextFrame();
		assert.equal(pixels(), net, 'image ' + i);
	}
	l.toggle();
	l.goTo(10);
	for (let i = 0; i < 20; i++) {
		nextFrame();
		assert.equal(pixels(), net, 'en pause, image ' + i);
	}
});

test('le réglage du sang : rouge, taches claires ou aucun', async () => {
	const { Gfx } = await import('../src/js/arene/Gfx.js');
	const hand = [CardType.SCISSOR, CardType.ANKH];
	const r = await bot(1004, hand);
	const tints = b => new Set(b.px32.filter(p => p >>> 24 === 255));
	const red = 0xFF0202C5, pale = 0xFF88FFCC;
	for (const [choice, wanted] of [[{ gore: true }, red], [{ gore: false }, pale], [{ gore: true, stains: false }, null], [{ gore: true }, red]]) {
		const o = SharedObject.getLocal('snake').data;
		delete o.stains;
		Object.assign(o, choice);
		Main.main({ mode: 'replay', data: { _id: 1, _hand: hand, _sid: 1004, _v: 2, _rec: r.rec, _player: { _name: 'Alice', _avatar: '' }, _score: r.report.score, _dateString: '26/12/2026' } });
		const l = Main.replay;
		l.goTo(l.total);
		for (let i = 0; l.target !== null && i < 5000; i++) nextFrame();
		const g = l.game, sol = g.stage.gore.bitmapData;
		assert.equal(g.score, r.report.score, 'le réglage ne change rien à la partie');
		g.snake.fxBloodSpot(0);
		g.snake.fxSplorch(60, 60);
		for (const c of [red, pale]) {
			assert.equal(tints(sol).has(c), c === wanted);
			assert.equal(tints(Gfx.bmpFx).has(c), c === wanted);
		}
		if (!wanted) assert.ok(sol.px32.every(p => !p), 'rien au sol');
	}
});

test('les images entre deux pas montrent le serpent qui avance, sans toucher à la partie', async () => {
	const hand = ['POTION_ORANGE', 'SCISSOR', 'PRUNE'].map(n => CardType[n]), r = await bot(1003, hand);
	Object.assign(SharedObject.getLocal('snake').data, { shakes: true, flashes: true, replaySpeed: 0 });
	Main.main({ mode: 'replay', data: { _id: 1, _hand: hand, _sid: 1003, _v: 2, _rec: r.rec, _player: { _name: 'Alice', _avatar: '' }, _score: r.report.score, _dateString: '26/12/2026' } });
	const l = Main.replay, places = [];
	const visit = o => {
		places.push(o._x, o._y, o._sx, o._sy, o._rot, o._g);
		o.children?.forEach(visit);
	};
	const state = () => {
		places.length = 0;
		visit(Screen.me.trg);
		const s = l.game.snake;
		return [...places, s.x, s.y, s.angle, s.length, s.rlength, s.queue, s.trq.length, l.game.parts.length];
	};
	host.smooth = true;
	try {
		let glides = 0;
		for (let i = 0; !l.results; i++) {
			assert.ok(i < 5000);
			nextFrame();
			const sn = l.game.snake, before = state();
			for (const k of [0.1, 0.6]) Screen.me.show(k);
			assert.ok(before.every((v, j) => v === state()[j] || Number.isNaN(v)), 'le jeu retrouve tout en place');
			if (!sn.late || sn.dead) continue;
			glides++;
			const [a, b] = [0.9, 0.1].map(late => sn.constructor.getRings(sn.trq, sn.length, late)[0]);
			const far = Math.hypot(sn.trq[0].x - a.x, sn.trq[0].y - a.y), near = Math.hypot(sn.trq[0].x - b.x, sn.trq[0].y - b.y);
			assert.ok(near < far, 'la tête avance d\'une image à l\'autre');
		}
		assert.ok(glides > 100);
		assert.deepEqual(report(l.game), r.report);
		l.toggle();
		nextFrame();
		nextFrame();
		Screen.me.show(0.5);
		assert.equal(Screen.me.show(0.7), false, 'en pause, rien à redessiner');
	} finally {
		host.smooth = false;
	}
});

test('entre deux pas, un objet glisse ; déplacé d\'un coup, il ne traverse pas l\'écran', () => {
	const root = new Sprite(), o = new Sprite(), seen = [];
	root.addChild(o);
	const show = (l, k) => between(l, k, () => seen.push(o.x));
	track(root);
	track(new Sprite());
	o.x = 10;
	const l = track(root);
	for (const k of [0, 0.3, 0.9]) show(l, k);
	o.x = 300;
	show(track(root), 0.5);
	assert.deepEqual(seen, [0, 3, 9, 300]);
	assert.equal(o.x, 300);
	assert.deepEqual(track(root), [], 'immobile');
});
