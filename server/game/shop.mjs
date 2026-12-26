import { Data } from '../../src/js/common/Data.js';
import { ShopRequestType } from '../../src/js/common/Protocol.js';
import { db, transaction } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';
import { addCards, drawCard, drawPack, owned } from './cards.mjs';
import { currentOffer } from './bazar.mjs';
import { pay } from './players.mjs';
import { lotteryState, runLottery } from './lottery.mjs';
import { settings } from './settings.mjs';

export async function collectionPage(player) {
	const l = await lotteryState(player);
	return {
		_priceCard: settings.card, _pricePack: settings.pack, _priceTicket: settings.ticket,
		_tickets: l.mine, _totalTickets: l.sold, _lotteryCard: l.card, _lotteryWinner: l.winner,
		_deal: await currentOffer(player),
		_cards: (await owned(db, player)).map(c => ({ _type: c.type, _num: c.n })),
	};
}

const LABELS = {
	[ShopRequestType.CRT_SINGLE]: 'Boutique : une carte',
	[ShopRequestType.CRT_PACK]: 'Boutique : lot de 10 cartes',
	[ShopRequestType.CRT_TICKET]: 'Ticket de tombola',
};

// _a : cartes obtenues, vide pour un ticket, null sans assez de jetons
export async function buy(player, { _type }) {
	const price = new Map([[ShopRequestType.CRT_SINGLE, settings.card], [ShopRequestType.CRT_PACK, settings.pack], [ShopRequestType.CRT_TICKET, settings.ticket]]).get(_type);
	if (!price) throw new HttpError('Achat inconnu.');
	const j = await runLottery();
	return transaction(async q => {
		if (!await pay(q, player, price, LABELS[_type])) return { _a: null };
		if (_type === ShopRequestType.CRT_TICKET) {
			await q.exec('INSERT INTO tickets (day, player, n) VALUES ($1, $2, 1) ON CONFLICT (day, player) DO UPDATE SET n = tickets.n + 1', j, player);
			return { _a: [] };
		}
		// Les petites collections ne reçoivent que des cartes à mojo positif, pour pouvoir composer une main
		const small = await q.val('SELECT COALESCE(SUM(n), 0)::int FROM cards WHERE player = $1', player) < Data.BUY_POSITIVE_ONLY_CAP;
		const cards = _type === ShopRequestType.CRT_PACK ? drawPack(small) : [drawCard(small)];
		await addCards(q, player, cards);
		return { _a: cards };
	});
}
