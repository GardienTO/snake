import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadImages } from '../server/game/engine.mjs';
import { CardType } from '../src/js/common/CardType.js';
import { nextFrame } from '../src/js/flash/index.js';
import { preview } from './preview.mjs';

test('la carte Essai remplace la main et bloque les autres cartes', async () => {
	loadImages();
	const types = [CardType.TRAINING, CardType.MAGNET, CardType.SCISSOR, CardType.HOURGLASS, CardType.SALT, CardType.POTION_BLUE];
	await preview('arene', { mode: 'browser', dom: '', data: { _cards: types.map(_type => ({ _type, _available: true })), _plays: 20, _age: null, _draft: null, _favorites: [] } });
	const { Browser } = await import('../src/js/arene/Browser.js');
	const b = Browser.me;
	const slot = t => b.nav.slots.find(s => s.card.type === t);
	const hand = () => b.getStaticHand().map(h => h.card.type);
	const wait = () => { for (let i = 0; i < 80; i++) nextFrame(); };

	b.nav.selectSlot(slot(CardType.MAGNET));
	wait();
	b.nav.selectSlot(slot(CardType.SALT));
	wait();
	assert.deepEqual(hand(), [CardType.MAGNET, CardType.SALT]);
	b.nav.selectSlot(slot(CardType.TRAINING));
	wait();
	assert.deepEqual(hand(), [CardType.TRAINING]);
	assert.equal(b.mojoTotal, 6);
	assert.equal(b.nav.slots.length, 5);
	assert.ok(b.nav.slots.every(s => s.locked));
	b.nav.selectSlot(slot(CardType.SCISSOR));
	wait();
	assert.deepEqual(hand(), [CardType.TRAINING]);
	b.removeCard(b.getStaticHand()[0]);
	wait();
	assert.ok(b.nav.slots.every(s => !s.locked));
	b.nav.selectSlot(slot(CardType.SCISSOR));
	assert.deepEqual(hand(), [CardType.SCISSOR]);
});
