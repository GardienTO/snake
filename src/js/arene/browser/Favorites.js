import { Codec } from '../../common/Codec.js';
import { Data } from '../../common/Data.js';
import { fields, int } from '../../common/compat.js';
import { Lang } from '../../common/Lang.js';
import { Texts } from '../../common/texts.js';
import { Sprite } from '../../flash/index.js';
import { Num } from '../../mt/Lib.js';
import { Element } from '../../pix/index.js';
import { Browser } from '../Browser.js';
import { Cs } from '../Cs.js';
import { Gfx } from '../Gfx.js';
import { Main } from '../Main.js';

const key = hand => hand.slice().sort((a, b) => a - b).join();
const names = types => [...new Set(types)].map(t => Texts[t].name).join(", ");

// Mains favorites : l'étoile garde la main choisie, un numéro la reprend
export class Favorites extends Sprite {
	static {
		fields(this, {
			hands: null,
			star: null,
			title: null,
			numbers: null,
			hint: null,
		});
	}

	static HEIGHT = 14;
	static STAR = 18;
	static NUMBER = 13;

	construct(hands) {
		super.construct();
		this.x = Cs.mcw - 4;
		this.y = Browser.me.getHandY() - Favorites.HEIGHT;

		this.star = new Element();
		this.star.drawFrame( Gfx.main.get("icon_star") );
		this.star.y = Favorites.HEIGHT * 0.5;
		this.addChild(this.star);

		this.title = this.addField(Lang.FAVORITES);
		this.numbers = [];

		Browser.me.dm.add(this, Browser.DP_BG_INTER);
		this.setHands(hands);
	}
	addField(str) {
		const f = Cs.getField(0xE0FFCC, 8, -1, "nokia");
		f.text = str;
		f.width = f.textWidth + 3;
		this.addChild(f);
		return f;
	}
	setHands(hands) {
		this.hands = hands;
		for (const f of this.numbers) this.removeChild(f);
		this.numbers = hands.map((h, i) => {
			const f = this.addField(String(i + 1));
			f.x = (i - hands.length) * Favorites.NUMBER + 3;
			return f;
		});
		this.title.x = -hands.length * Favorites.NUMBER - int(this.title.width);
		this.title.visible = hands.length > 0;
		// À gauche : les numéros ne bougent pas quand elle apparaît
		this.star.x = (hands.length > 0 ? this.title.x : 0) - Favorites.STAR * 0.5;
		this.maj();
	}

	current() {
		return Browser.me.getStaticHand().map(hc => hc.card.type);
	}
	// Place de la main choisie parmi les favorites, -1 si elle n'y est pas
	getKept() {
		const k = key(this.current());
		return this.hands.findIndex(h => key(h) == k);
	}
	// Cartes qu'il manque pour jouer cette main : aujourd'hui, ou même demain si all
	missing(hand, all = false) {
		const free = Browser.me.data._cards.filter(o => all || o._available).map(o => o._type);
		return hand.filter(t => {
			const i = free.indexOf(t);
			if( i >= 0 ) free.splice(i, 1);
			return i < 0;
		});
	}

	maj() {
		const kept = this.getKept();
		this.star.visible = Browser.me.mojoBox.ready;
		this.star.alpha = kept >= 0 ? 1 : 0.6;
		this.numbers.forEach((f, i) => {
			f.textColor = i == kept ? 0xFFF000 : 0xE0FFCC;
			f.alpha = i != kept && this.missing(this.hands[i]).length > 0 ? 0.4 : 1;
		});
	}

	// Sous la souris : "star", le numéro d'une main, ou null
	getOver() {
		const pos = Cs.getMousePos(this);
		if( pos.x >= 0 || pos.y < 0 || pos.y >= Favorites.HEIGHT ) return null;
		if( this.star.visible && Math.abs(pos.x - this.star.x) < Favorites.STAR * 0.5 ) return "star";
		const id = this.hands.length + Math.floor(pos.x / Favorites.NUMBER);
		return id >= 0 ? id : null;
	}
	getHint() {
		const over = this.getOver();
		if( over == null ) return null;
		if( over == "star" ) {
			if( this.getKept() >= 0 ) return Lang.FAVORITES_FORGET;
			return this.hands.length < Data.FAVORITES_MAX ? Lang.FAVORITES_KEEP : Lang.FAVORITES_FULL.replace("%0", Data.FAVORITES_MAX);
		}
		const hand = this.hands[over], lost = this.missing(hand, true), missing = this.missing(hand);
		if( lost.length > 0 ) return Lang.FAVORITES_LOST.replace("%0", names(lost));
		return missing.length > 0 ? Lang.FAVORITES_MISSING + names(missing) : names(hand);
	}
	checkOut() {
		if( this.hint == null || this.hint == this.getHint() ) return;
		this.hint = null;
		Browser.me.removeHint();
	}
	checkIn() {
		if( this.hint != null ) return;
		this.hint = this.getHint();
		if( this.hint != null ) Browser.me.displayHint(this.hint);
	}

	click() {
		const over = this.getOver(), kept = this.getKept();
		if( over == null ) return;
		if( over == "star" ) {
			if( kept >= 0 ) this.forget(kept);
			else if( this.hands.length < Data.FAVORITES_MAX ) this.save( [...this.hands, this.current()] );
		}
		else if( this.missing(this.hands[over], true).length > 0 ) this.forget(over);
		else if( over != kept && this.missing(this.hands[over]).length == 0 ) this.select(this.hands[over]);
	}
	forget(id) {
		this.save( this.hands.filter((h, i) => i != id) );
	}
	save(hands) {
		Codec.load(Main.domain + "/favorites", { _hands:hands }, () => this.setHands(hands));
	}
	select(hand) {
		const b = Browser.me;
		for (const hc of b.hand.slice()) {
			hc.insertInPool();
			if( !hc.leave ) b.incMojoTotal( -hc.card.mojo );
		}
		b.nav.maj();
		for (const type of hand) b.nav.selectSlot( b.nav.slots.find(slot => slot.card.type == type) );
		// Celles qui étaient loin dans la liste partent du bord de l'écran
		for (const hc of b.hand) {
			hc.x = Num.mm(-60, hc.x, Cs.mcw + 60);
			hc.moveToHand();
		}
	}
}
