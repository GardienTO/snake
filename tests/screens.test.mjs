// D'une page à l'autre sans recharger le site : chaque écran relancé doit être le même qu'au premier lancement
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadImages } from '../server/game/engine.mjs';
import { Lib, host, nextFrame, reset } from '../src/js/flash/index.js';
import { PixSprite, Screen } from '../src/js/pix/index.js';
import { ScoreSection } from '../src/js/common/Protocol.js';
import { preview } from './preview.mjs';

const DATA = {
	collection: () => ({ dom: '', data: { _priceCard: 50, _pricePack: 460, _priceTicket: 10, _tickets: 0, _totalTickets: 0, _cards: [{ _type: 3, _num: 2 }, { _type: 40, _num: 1 }],
		_deal: { _card: 5, _price: 8 }, _lotteryCard: 5, _lotteryWinner: { _name: 'Ana', _url: '' }, _tokens: () => 1000 } }),
	score: () => ({ dom: null, data: { _sections: [ScoreSection.SS_FRIENDS, ScoreSection.SS_TOP], _me: 'Ana' } }),
	fruit: () => ({ data: { _list: Array.from({ length: 301 }, (_, i) => i % 7) } }),
	quest: () => ({ dom: '', data: { _list: Array.from({ length: 8 }, (_, i) => ({ _id: i + 1, _desc: 'essai', _success: i % 2 === 0, _visible: true })) } }),
};

test('écrans relancés après un changement de page', async t => {
	loadImages();
	const { random } = Math;
	t.after(() => Math.random = random);
	const launch = async name => {
		let n = 1;
		Math.random = () => (n = n * 16807 % 2147483647) / 2147483647;
		const { image } = await preview(name, DATA[name](), { images: 30, clicks: [[52, 156, 10]], replies: { selScore: { _list: [] } } });
		reset();
		assert.equal(Lib.current.children.length, 0);
		assert.equal(PixSprite.all.length, 0);
		assert.equal(Screen.me, null);
		assert.equal(host.photos.length, 0);
		nextFrame();
		return image;
	};
	const first = {};
	for (const name in DATA) first[name] = await launch(name);
	for (const name of ['quest', 'collection', 'fruit', 'score', 'collection']) assert.ok(first[name].equals(await launch(name)), `${name} : image différente`);
	assert.ok(new Set(Object.values(first).map(b => b.toString('latin1'))).size === 4);
});
