import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadImages } from '../server/game/engine.mjs';
import { CardType } from '../src/js/common/CardType.js';
import { Data } from '../src/js/common/Data.js';
import { Lib, mouse, nextFrame } from '../src/js/flash/index.js';
import { preview } from './preview.mjs';

test('les mains favorites se gardent, se reprennent dans l\'ordre et s\'oublient', async () => {
	loadImages();
	// Langue, Arrosoir, Herbicide et Zippo font 6 points, comme Essai toute seule
	const hand = [6, 0, 4, 1], training = [CardType.TRAINING], lost = [CardType.MAGNET, 1];
	const types = [...hand, CardType.SALT, ...training];
	const { calls } = await preview('arene', { mode: 'browser', dom: 'arene', data: { _cards: types.map(_type => ({ _type, _available: true })), _plays: 20, _draft: null, _favorites: [] } }, { replies: { favorites: { ok: true } } });
	const { Browser } = await import('../src/js/arene/Browser.js');
	const b = Browser.me, { favorites } = b, scene = Lib.current.stage;
	const current = () => b.getStaticHand().map(hc => hc.card.type);
	const wait = async () => {
		for (let i = 0; i < 60; i++) nextFrame();
		await new Promise(r => setImmediate(r));
	};
	const over = async x => {
		scene.mouseX = (favorites.x + x) * 2;
		scene.mouseY = (favorites.y + 7) * 2;
		mouse('mouseMove');
		await wait();
	};
	const click = async x => {
		await over(x);
		mouse('click');
		await wait();
	};
	const star = () => favorites.star.x, number = n => favorites.numbers[n - 1].x + 3;
	const choose = types => types.forEach(t => b.nav.selectSlot(b.nav.slots.find(s => s.card.type === t)));
	const saved = () => {
		assert.equal(calls.at(-1)[0], 'arene/favorites');
		assert.deepEqual(calls.at(-1)[1]._hands, favorites.hands);
		return favorites.hands;
	};

	await click(star());
	assert.equal(calls.length, 0, 'rien à garder sans main complète');
	choose(hand);
	await click(star());
	assert.deepEqual(saved(), [hand]);
	choose(training);
	await click(star());
	assert.deepEqual(saved(), [hand, training]);
	assert.equal(favorites.getKept(), 1);

	b.removeCard(b.getStaticHand()[0]);
	await click(number(1));
	assert.deepEqual(current(), hand);
	assert.equal(favorites.getOver(), 0, 'le numéro reste sous la souris');
	assert.equal(b.mojoTotal, 6);
	assert.ok(b.mojoBox.ready && b.nav.slots.every(s => !s.locked));
	assert.deepEqual(new Set(b.nav.slots.map(s => s.card.type)), new Set([CardType.SALT, ...training]));
	await click(number(2));
	assert.deepEqual(current(), training);

	// Une carte déjà jouée : la main ne change pas
	const card = b.data._cards.find(o => o._type === hand[0]), n = calls.length;
	card._available = false;
	await click(number(1));
	assert.deepEqual(current(), training);
	assert.match(favorites.hint, /^Pas disponible aujourd'hui : [^,]+$/);
	card._available = true;
	assert.equal(calls.length, n);

	// Une carte qu'on n'a plus : un clic oublie la main
	favorites.setHands([lost, hand]);
	await over(number(1));
	assert.match(favorites.hint, /^Vous n'avez plus : [^,]+\. Cliquez/);
	await click(number(1));
	assert.deepEqual(saved(), [hand]);

	const full = Array(Data.FAVORITES_MAX).fill(hand), before = calls.length;
	favorites.setHands(full);
	await click(star());
	assert.match(favorites.hint, /déjà 5 mains/);
	assert.equal(calls.length, before);
	favorites.setHands([hand, training]);
	await click(star());
	assert.deepEqual(saved(), [hand]);
});
