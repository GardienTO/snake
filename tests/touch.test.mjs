import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspect } from '../server/game/anticheat.mjs';
import { done, launch, loadImages, report } from '../server/game/engine.mjs';
import { judge } from '../server/game/referee.mjs';
import { Cs } from '../src/js/arene/Cs.js';
import { Game } from '../src/js/arene/Game.js';
import { CardType } from '../src/js/common/CardType.js';
import { Data } from '../src/js/common/Data.js';
import { ControlType } from '../src/js/common/Protocol.js';
import { Recording } from '../src/js/common/recording.js';
import { Lib, SharedObject, host, mouse, nextFrame, reset } from '../src/js/flash/index.js';
import { down, holdArrows, holdStick, move, press, release, stick, up } from '../src/js/pages/touch.js';
import { preview } from './preview.mjs';

const finger = pointerId => ({ pointerType: 'touch', pointerId }), cursor = { pointerType: 'mouse', pointerId: 1 };
const { touch } = host;
const state = () => [touch.on, touch.guide, touch.thrust];

test('le premier doigt guide, les autres accélèrent', () => {
	assert.equal(down(finger(5), 0, 0), true);
	assert.deepEqual(state(), [true, true, false]);
	assert.equal(down(finger(6), 0, 0), false);
	assert.deepEqual(state(), [true, true, true]);
	assert.deepEqual([move(finger(5)), move(finger(6))], [true, false]);
	assert.equal(up(finger(6)), false);
	assert.deepEqual(state(), [true, true, false]);
	press(finger(7));
	assert.equal(up(finger(5)), true);
	assert.deepEqual(state(), [true, false, true]);
	up(finger(7));
	assert.equal(move(cursor), true);
	assert.deepEqual(state(), [false, false, false]);
});

test('le joystick donne une direction et suit le pouce', () => {
	const at = (id, clientX, clientY) => ({ ...finger(id), clientX, clientY });
	holdStick(at(1, 100, 100));
	assert.deepEqual([touch.angle, touch.guide], [null, true]);
	move(at(1, 105, 100));
	assert.equal(touch.angle, null, 'petit tremblement : tout droit');
	move(at(1, 100, 130));
	assert.equal(touch.angle, Math.PI / 2);
	move(at(1, 200, 100));
	assert.deepEqual([touch.angle, Math.round(stick.x), Math.round(stick.dx)], [0, 152, 48]);
	press(at(2, 700, 100));
	assert.equal(touch.thrust, true);
	up(at(1, 200, 100));
	assert.deepEqual([touch.angle, stick.held, touch.thrust], [null, false, true]);
	release();
	assert.equal(touch.thrust, false);
});

test('joystick posé sur une carte : elle n\'est jouée que si le doigt se relève aussitôt', () => {
	const at = (clientX, timeStamp) => ({ ...finger(1), clientX, clientY: 0, timeStamp });
	let played = 0;
	host.tap = () => ++played > 0;
	touch.floating = true;
	down(at(50, 0), 100, 0);
	assert.equal(played, 0);
	up(at(50, 100));
	assert.equal(played, 1);
	down(at(50, 1000), 100, 0);
	up(at(50, 1500));
	down(at(50, 2000), 100, 0);
	move(at(80, 2050));
	assert.equal(touch.angle, 0);
	up(at(80, 2100));
	assert.equal(played, 1);
	touch.floating = false;
	host.tap = () => false;
});

test('les flèches : le pouce glisse de l\'une à l\'autre', () => {
	const at = clientX => ({ ...finger(1), clientX, clientY: 0, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 140 }) } });
	holdArrows(at(30));
	assert.equal(touch.turn, -1);
	move(at(100));
	assert.equal(touch.turn, 1);
	up(at(100));
	assert.equal(touch.turn, 0);
});

test('une partie au joystick, puis aux flèches choisies en pause', async () => {
	loadImages();
	const seed = 77, hand = [];
	Object.assign(SharedObject.getLocal('snake').data, { controlType: 2, touchType: 1 });
	down(finger(1), 0, 0);
	up(finger(1));
	const g = launch({ seed, hand, version: Data.GAME_VERSION });
	const last = () => Recording.read(Recording.write(g.record.slice(0, g.recordIndex))).at(-1);
	while (!g.rgtimer) g.update();
	assert.equal(g.controlType, ControlType.CT_ORTHO);
	for (const [side, command] of [[-1, 1], [1, 2]]) {
		touch.angle = g.snake.angle + side;
		g.update();
		assert.equal(last(), command);
	}
	release();
	g.update();
	assert.equal(last(), 0);
	Cs.setControl(2);
	g.initParams();
	assert.equal(SharedObject.getLocal('snake').data.controlType, 2, 'le mode du PC ne change pas');
	touch.turn = -1;
	touch.thrust = true;
	g.update();
	assert.equal(last(), 3);
	release();
	for (let i = 0; i < 20000 && !done(g); i++) g.update();
	const rec = Recording.write(g.record.slice(0, g.recordIndex)), r = report(g);
	assert.equal(inspect(rec, hand).reason, undefined);
	assert.deepEqual(await judge({ seed, hand, version: Data.GAME_VERSION, rec }), r);
	reset();
});

test('une partie au doigt : guider, accélérer, jouer une carte, puis l\'arbitre retrouve le score', async () => {
	loadImages();
	const seed = 4242, hand = [CardType.MAGNET, CardType.SCISSOR], scene = Lib.current.stage;
	// Un clavier choisi dans les réglages ne gêne pas
	Object.assign(SharedObject.getLocal('snake').data, { controlType: 2, touchType: 0 });
	down(finger(1), 0, 0);
	const g = launch({ seed, hand, version: Data.GAME_VERSION });
	const last = () => Recording.read(Recording.write(g.record.slice(0, g.recordIndex))).slice(-3);
	const advance = n => { while (n--) g.update(); };
	const aim = side => {
		const { x, y, angle } = g.snake, a = angle + side * 1.2;
		scene.mouseX = (x + Math.cos(a) * 60 + g.stage.root.x) * 2;
		scene.mouseY = (y + Math.sin(a) * 60 + g.stage.root.y) * 2;
	};
	while (!g.rgtimer) g.update();
	advance(12);
	for (const [side, command] of [[-1, 1], [1, 2]]) {
		aim(side);
		advance(1);
		assert.equal(last().at(-1), command);
	}
	aim(1);
	up(finger(1));
	advance(1);
	assert.equal(last().at(-1), 0, 'doigt levé : tout droit');
	down(finger(2), 0, 0);
	down(finger(3), 0, 0);
	advance(1);
	assert.equal(last().at(-1), 3, 'deuxième doigt : accélération');
	up(finger(3));
	const id = g.cards.findIndex(c => c.mcKey), { x, y } = Game.getCardPos(id);
	assert.equal(g.tap(400, 210), false);
	assert.equal(g.tap(x * 2, y * 2), true);
	advance(1);
	assert.equal(last().at(-1), 4 + id, 'carte touchée');
	up(finger(2));
	for (let i = 0; i < 20000 && !done(g); i++) g.update();
	const rec = Recording.write(g.record.slice(0, g.recordIndex)), r = report(g);
	assert.equal(inspect(rec, hand).reason, undefined);
	assert.deepEqual(await judge({ seed, hand, version: Data.GAME_VERSION, rec }), r);
	reset();
});

test('les boutons ne vont dans la marge de droite que si rien ne s\'y affiche', () => {
	const { BOUNTY, PICK_AXE, SAW, BRAKE, MAGNET, SCISSOR, SALT } = CardType, { call } = host;
	let last;
	host.call = (name, [detail]) => name === '_play' && (last = detail);
	for (const [hand, free] of [[[], true], [[MAGNET, SCISSOR, SAW], true], [[MAGNET, SCISSOR, SALT, SAW], false], [[BOUNTY], false], [[PICK_AXE], false], [[SAW, BRAKE], false]]) {
		launch({ seed: 5, hand, version: Data.GAME_VERSION });
		assert.equal(last.free, free, hand.join());
		reset();
	}
	host.call = call;
});

test('la liste de cartes glisse sous le doigt sans en choisir une', async () => {
	const cards = Data.CARDS.map((_, _type) => ({ _type, _available: true }));
	const page = { mode: 'browser', dom: 'arene', data: { _cards: cards, _plays: 20, _draft: null, _favorites: [] } };
	const { Browser } = await import('../src/js/arene/Browser.js');
	await preview('arene', page);
	const scene = Lib.current.stage, { nav } = Browser.me, at = x => [scene.mouseX, scene.mouseY] = [x, 80];
	at(700);
	down(finger(1), 700, 80);
	nextFrame();
	const before = nav.scroll.x;
	for (let x = 700; x >= 500; x -= 20) {
		at(x);
		nextFrame();
	}
	assert.ok(Math.abs(nav.scroll.x - before + 100) < 12, `${before} → ${nav.scroll.x}`);
	up(finger(1));
	mouse('click');
	assert.equal(Browser.me.hand.length, 0);
	for (let i = 0; i < 100; i++) nextFrame();
	const rest = nav.scroll.x;
	nextFrame();
	assert.equal(nav.scroll.x, rest, 'la liste s\'arrête');
	at(400);
	down(finger(2), 400, 80);
	nextFrame();
	up(finger(2));
	mouse('click');
	assert.equal(Browser.me.hand.length, 1, 'toucher une carte la choisit');
});
