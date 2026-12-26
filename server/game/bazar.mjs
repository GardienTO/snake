// Bazar : Mephistouf propose d'acheter des cartes du joueur, on peut faire monter le prix tant qu'il est d'humeur
import { Data } from '../../src/js/common/Data.js';
import { CardType } from '../../src/js/common/CardType.js';
import { BazarRequest } from '../../src/js/common/Protocol.js';
import { transaction } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { day } from '../core/time.mjs';
import { CARDS, pickRandom } from './cards.mjs';
import { addTokens } from './players.mjs';

async function newOffer(q, player) {
	const l = await q.all('SELECT type, n FROM cards WHERE player = $1 AND n > 0', player);
	const n = l.reduce((s, c) => s + c.n, 0);
	// La carte Essai ne se rachète pas : elle sert toujours
	const forSale = l.filter(c => c.type !== CardType.TRAINING);
	if (n < Data.BAZAR_MIN_CARD || !forSale.length) return null;
	const card = pickRandom(forSale.flatMap(c => Array(c.n).fill(c.type)));
	const d = Data.getDeal(card, Data.BAZAR_AVERAGE_PRICES['CUR'.indexOf(CARDS[card].freq)]);
	return { card, price: Math.max(1, d.price), raises: d.deal };
}
const offerView = o => o && { _card: o.card, _price: o.price };

async function today(q, player) {
	const j = day();
	await q.exec('INSERT INTO bazar (player, day, mood, offers) VALUES ($1, $2, 0, 0) ON CONFLICT (player) DO NOTHING', player, '2000-01-01');
	let b = await q.one('SELECT * FROM bazar WHERE player = $1 FOR UPDATE', player);
	if (b.day !== j) {
		b = { player, day: j, mood: pickRandom(Data.BAZAR_STARTING_MOODS), offers: pickRandom(Data.BAZAR_STARTING_DEALS), offer: null };
		await save(q, b);
	}
	return b;
}
const save = (q, b) => q.exec('UPDATE bazar SET day = $2, mood = $3, offers = $4, offer = $5 WHERE player = $1', b.player, b.day, b.mood, b.offers, b.offer && JSON.stringify(b.offer));

async function nextOffer(q, b) {
	b.offer = b.offers > 0 ? await newOffer(q, b.player) : null;
	if (b.offer) b.offers--;
}

export function currentOffer(player) {
	return transaction(async q => {
		const b = await today(q, player);
		// La carte proposée a pu partir entre-temps
		if (b.offer && !await q.val('SELECT 1 FROM cards WHERE player = $1 AND type = $2 AND n > 0', player, b.offer.card)) b.offer = null;
		if (!b.offer) {
			await nextOffer(q, b);
			await save(q, b);
		}
		return offerView(b.offer);
	});
}

export function sell(player, request) {
	return transaction(async q => {
		const b = await today(q, player);
		const o = b.offer;
		if (!o) return { _price: -1, _next: null };
		let price = o.price;
		if (request === BazarRequest.BRT_MORE) {
			const h = o.raises.shift();
			if (h) price = o.price += h;
			else if (--b.mood < 0) {
				price = -1;
				b.offers = 0;
				b.offer = null;
			}
		} else if (request === BazarRequest.BRT_OK) {
			if (!await q.exec('UPDATE cards SET n = n - 1 WHERE player = $1 AND type = $2 AND n > 0', player, o.card)) price = -1;
			else await addTokens(q, player, o.price, 'Bazar : carte vendue');
			await nextOffer(q, b);
		} else if (request === BazarRequest.BRT_NO) await nextOffer(q, b);
		else throw new HttpError('Réponse inconnue.');
		await save(q, b);
		return { _price: price, _next: request === BazarRequest.BRT_MORE ? null : offerView(b.offer) };
	});
}
