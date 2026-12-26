import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { loadImages } from '../server/game/engine.mjs';
import { preview } from './preview.mjs';

test('boutique : ce qui coûte trop cher est grisé et ne s\'achète pas', async () => {
	loadImages();
	const { page, replies } = JSON.parse(readFileSync(new URL('data/collection.json', import.meta.url)));
	page.data._tokens = () => 380;
	// Onglet boutique, puis le lot à 460 jetons, puis la carte à 50
	const r = await preview('collection', page, { replies, clicks: [[52, 156, 60]] });
	const { Collection } = await import('../src/js/collection/Collection.js');
	const { But } = await import('../src/js/collection/But.js');
	const buttons = () => Collection.me.module.page.children.filter(e => e instanceof But);
	assert.deepEqual(buttons().map(b => b.disabled), [false, true, false]);
	buttons()[1].click(null);
	assert.equal(r.calls.length, 0);
	buttons()[1].over(null);
	assert.equal(Collection.me.module.fieldDesc.text, 'Pas assez de jetons !');
	buttons()[0].click(null);
	assert.equal(r.calls.length, 1);

	// Lot de 10 : rares, normales, communes ; puis retour tout seul à la boutique
	const { nextFrame } = await import('../src/js/flash/index.js');
	const { Data } = await import('../src/js/common/Data.js');
	const advance = async n => {
		for (let i = 0; i < n; i++) {
			nextFrame();
			await new Promise(ok => setImmediate(ok));
		}
	};
	await advance(5);
	const m = Collection.me.module;
	const order = m.cards.map(c => 'CUR'.indexOf(Data.CARDS[c.type].freq));
	assert.equal(order.length, 10);
	assert.deepEqual(order, order.toSorted((x, y) => y - x));
	await advance(230);
	assert.equal(m.step, 2, 'cartes affichées');
	m.displayDesc('lecture');
	await advance(300);
	assert.equal(m.step, 2, 'on attend pendant la lecture d\'une carte');
	m.displayDesc('');
	await advance(200);
	assert.equal(m.step, 2);
	await advance(160);
	assert.equal(m.step, 0);
	assert.equal(buttons().length, 3, 'retour à la boutique');
});

test('collection : complétion sur toutes les cartes du jeu, sans Essai', async () => {
	const { CardDisplay } = await import('../src/js/collection/mod/CardDisplay.js');
	const { CardType } = await import('../src/js/common/CardType.js');
	const text = types => new CardDisplay(types.map(_type => ({ _type, _num: 1 }))).fieldRight.text;
	assert.match(text([CardType.TRAINING, CardType.POO, CardType.PIN]), /cartes : 2 complétion : 1%/);
	assert.match(text(Object.values(CardType)), /cartes : 130 complétion : 100%/);
});
