import { Texts } from './texts.js';
import { Obj, random } from './compat.js';
import { Cards } from './cards.js';
import { CardType } from './CardType.js';

export class Data extends Obj {
	static CARDS = Cards;
	static TEXT = Texts;

	static BUY_POSITIVE_ONLY_CAP = 10;
	static CARD_COST = 50;
	static BOOSTER_COST = 460;
	static TICKET_COST = 10;
	static CNX_RETRY_TIME = 30000;
	static CNX_RETRY_MAX = 20;

	static MS_PER_FRAME = 25;
	// 2 : les commandes du joueur changent le hasard. Les parties plus anciennes se rejouent avec la leur
	static GAME_VERSION = 2;

	static DRAFT_COST = 500;
	static DRAFT_PLAYER_MAX = 6;
	static DRAFT_TIME_OPEN = 18;
	static DRAFT_TIME_CLOSE = 20;
	static DRAFT_TIME_PICK = 8000;
	static DRAFT_PRIZES = [200, 100, 50];

	static MOJO_PLAY = 6;
	static FAVORITES_MAX = 5;
	static START_CARDS = [CardType.TRAINING, CardType.MAGNET, CardType.CRYSTAL_BALL, CardType.WINDMILL_SMALL, CardType.POTION_BLUE, CardType.SCISSOR, CardType.HOURGLASS, CardType.SALT];
	 static QUEST_CARDS = [CardType.FEATHER, CardType.TONGUE, CardType.TRONCONNEUSE, CardType.LOUD_SPEAKER, CardType.RAINBOW, CardType.KAZOO];

	static BAZAR_AVERAGE_PRICES = [5, 15, 30];
	static BAZAR_STARTING_MOODS = [0, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 6, 7];
	static BAZAR_STARTING_DEALS = [1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5];
	static BAZAR_MIN_CARD = 20;

	static getDeal(ct,averagePrice) {
		const freq = Data.CARDS[ct].freq;
		const inc = freq == "C" ? 1 : freq == "U" ? 3 : freq == "R" ? 5 : null;

		let price = averagePrice + random(inc) * (random(2) * 2 - 1);
		let bonus = 0;
		if( random(2)==0 ) bonus = random(inc*2);
		price -= bonus;

		const a = [];
		while( bonus>0 && a.length < 10 ) {
			if( random(2) == 0 ) {
				const inc = random(bonus) + 1;
				bonus -= inc;
				a.push(inc);
			}
			a.push(null);
		}
		return {price : price, deal : a} ;
	}

	static getCardMax() {
		const a = Object.keys(CardType);
		return a.length;
	}
}
