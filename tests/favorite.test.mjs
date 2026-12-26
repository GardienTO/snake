import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadImages } from '../server/game/engine.mjs';
import { CardType } from '../src/js/common/CardType.js';
import { Lib, mouse, nextFrame } from '../src/js/flash/index.js';
import { preview } from './preview.mjs';

test('la main favorite se garde, se reprend dans l\'ordre et s\'oublie', async () => {
	loadImages();
	const { SALT, TRAINING } = CardType;
	// Langue, Arrosoir, Herbicide et Zippo font 6 points ; Salt et Essai ne servent qu'à changer de main
	const hand = [6, 0, 4, 1], types = [...hand, SALT, TRAINING];
	const { calls } = await preview('arene', { mode: 'browser', dom: 'arene', data: { _cards: types.map(_type => ({ _type, _available: true })), _plays: 20, _draft: null, _favorite: null } }, { replies: { favorite: { ok: true } } });
	const { Browser } = await import('../src/js/arene/Browser.js');
	const b = Browser.me, { favorite } = b, scene = Lib.current.stage;
	const current = () => b.getStaticHand().map(hc => hc.card.type);
	const wait = async () => {
		for (let i = 0; i < 60; i++) nextFrame();
		await new Promise(r => setImmediate(r));
	};
	const click = async dx => {
		scene.mouseX = (favorite.x + dx) * 2;
		scene.mouseY = (favorite.y + 7) * 2;
		mouse('mouseMove');
		await wait();
		mouse('click');
		await wait();
	};
	const choose = types => types.forEach(t => b.nav.selectSlot(b.nav.slots.find(s => s.card.type === t)));
	const STAR = 9, TEXT = -20;

	await click(STAR);
	assert.equal(calls.length, 0, 'rien à garder sans main complète');
	choose(hand);
	await click(STAR);
	assert.deepEqual(calls.at(-1), ['arene/favorite', { _cards: hand }]);
	assert.ok(favorite.isKept() && !favorite.field.visible);

	choose([TRAINING]);
	await click(TEXT);
	assert.deepEqual(current(), hand);
	assert.equal(b.mojoTotal, 6);
	assert.ok(b.mojoBox.ready && b.nav.slots.every(s => !s.locked));
	assert.deepEqual(b.nav.slots.map(s => s.card.type).sort(), [SALT, TRAINING].sort());

	// Une carte déjà jouée : la main ne change pas
	choose([TRAINING]);
	b.data._cards.find(o => o._type === hand[0])._available = false;
	await click(TEXT);
	assert.deepEqual(current(), [TRAINING]);
	assert.match(favorite.getHint(), /^Pas disponible aujourd'hui : [^,]+$/);
	b.data._cards.find(o => o._type === hand[0])._available = true;

	await click(TEXT);
	await click(STAR);
	assert.deepEqual(calls.at(-1), ['arene/favorite', { _cards: null }]);
	assert.equal(favorite.hand, null);
});
