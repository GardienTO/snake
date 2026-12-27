import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadImages } from '../server/game/engine.mjs';
import { judge } from '../server/game/referee.mjs';
import { Fruit } from '../src/js/arene/Fruit.js';
import { Main } from '../src/js/arene/Main.js';
import { DEMO } from '../src/js/arene/demos.js';
import { Recording } from '../src/js/common/recording.js';
import { Maths } from '../src/js/common/maths.js';
import { nextFrame } from '../src/js/flash/index.js';
import { bot } from './helpers.mjs';

test('les démonstrations d\'origine se rejouent à l\'image près', () => {
	loadImages();
	Main.init();
	// La 7e meurt avant la fin de son enregistrement, la 9e est la copie de la 8e
	for (const k of [0, 1, 2, 3, 4, 5, 7]) {
		const d = DEMO[k];
		Main.launchGame(d._id, d._hand, d._sid, d._rec, true);
		const g = Main.game;
		while (!(g.snake ? g.snake.dead : g.score && g.stepIntro === 1)) nextFrame();
		assert.equal(g.rgtimer, Recording.read(d._rec).filter(c => c < 3).length, 'démonstration ' + k);
	}
});

test('l\'arbitre retrouve le score d\'une partie jouée', async () => {
	// La dernière sort avec la carte Exit alors que la queue saigne encore
	for (const version of [1, 2]) for (const [hand, seed] of [[[3, 8], 4242], [[60, 24], 4242], [[13, 37, 58], 4242], [[59, 31, 117, 10], 1059]]) {
		const r = await bot(seed, hand, version);
		assert.deepEqual(await judge({ seed, hand, version, rec: r.rec }), r.report);
	}
});

test('une bombe qui touche deux fois n\'empêche pas la partie de finir', async () => {
	// Tennis, bombe, Ankh, nuage, aimant
	const seed = 345537782, hand = [58, 16, 11, 28, 82], r = await bot(seed, hand, 2);
	assert.deepEqual(await judge({ seed, hand, version: 2, rec: r.rec }), r.report);
});

test('deux fruits à égalité gardent leur ordre dans tous les navigateurs', () => {
	Fruit.rankLimit = 10;
	assert.equal(Fruit.rankLimitSort(8, 12), 0);
	assert.ok(Fruit.rankLimitSort(9, 12) < 0 && Fruit.rankLimitSort(7, 12) > 0);
});

test('un enregistrement coupé n\'a pas de score', async () => {
	const r = await bot(7, [3, 8]);
	const c = Recording.read(r.rec);
	assert.equal(await judge({ seed: 7, hand: [3, 8], version: 2, rec: Recording.write(c.slice(0, c.length >> 1)) }), null);
});

test('les commandes du joueur changent la suite du hasard', () => {
	const next = (version, turn) => {
		Main.launchGame(0, [3, 8], 4242, Recording.write([0, turn, 0]), false, version);
		const g = Main.game;
		while (g.rgtimer < 3) g.update();
		return g.seed.seed;
	};
	assert.equal(next(1, 1), next(1, 2), 'anciennes parties');
	assert.equal(next(2, 1), next(2, 1));
	assert.equal(new Set([0, 1, 2].map(t => next(2, t))).size, 3);
	assert.equal(next(2, 0), next(1, 0));
});

test('les fonctions mathématiques du jeu sont exactes', () => {
	for (let i = -2000; i < 2000; i++) {
		const x = i * 0.037;
		assert.ok(Math.abs(Maths.sin(x) - Math.sin(x)) < 1e-15 && Math.abs(Maths.cos(x) - Math.cos(x)) < 1e-15);
		assert.ok(Math.abs(Maths.atan2(x, 1.7) - Math.atan2(x, 1.7)) < 1e-15);
		if (x > 0) assert.ok(Math.abs(Maths.pow(x, 0.77) / Math.pow(x, 0.77) - 1) < 1e-13);
	}
});
