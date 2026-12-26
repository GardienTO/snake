import { Codec } from '../../common/Codec.js';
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

// Main favorite : l'étoile garde la main choisie, le texte la reprend
export class Favorite extends Sprite {
	static {
		fields(this, {
			hand: null,
			star: null,
			field: null,
			hint: null,
		});
	}

	static HEIGHT = 14;
	static STAR = 18;

	construct(hand) {
		super.construct();
		this.hand = hand;
		this.x = Cs.mcw - Favorite.STAR - 4;
		this.y = Browser.me.getHandY() - Favorite.HEIGHT;

		this.star = new Element();
		this.star.drawFrame( Gfx.main.get("icon_star") );
		this.star.x = Favorite.STAR * 0.5;
		this.star.y = Favorite.HEIGHT * 0.5;
		this.addChild(this.star);

		this.field = Cs.getField(0xE0FFCC, 8, -1, "nokia");
		this.field.text = Lang.FAVORITE;
		this.field.width = this.field.textWidth + 3;
		this.addChild(this.field);

		Browser.me.dm.add(this, Browser.DP_BG_INTER);
		this.maj();
	}

	current() {
		return Browser.me.getStaticHand().map(hc => hc.card.type);
	}
	isKept() {
		return this.hand != null && key(this.hand) == key(this.current());
	}
	// Cartes de la main favorite déjà jouées aujourd'hui, ou que le joueur n'a plus
	missing() {
		const free = Browser.me.data._cards.filter(o => o._available).map(o => o._type);
		return this.hand.filter(t => {
			const i = free.indexOf(t);
			if( i >= 0 ) free.splice(i, 1);
			return i < 0;
		});
	}

	maj() {
		const kept = this.isKept();
		this.star.visible = Browser.me.mojoBox.ready;
		this.star.alpha = kept ? 1 : 0.6;
		this.field.visible = this.hand != null && !kept;
		this.field.x = (this.star.visible ? 0 : Favorite.STAR) - int(this.field.width);
		if( this.field.visible ) this.field.alpha = this.missing().length > 0 ? 0.4 : 1;
	}

	isOver(o, x, width) {
		const pos = Cs.getMousePos(this);
		return o.visible && pos.x >= x && pos.x < x + width && pos.y >= 0 && pos.y < Favorite.HEIGHT;
	}
	overStar() {
		return this.isOver(this.star, 0, Favorite.STAR);
	}
	overField() {
		return this.isOver(this.field, this.field.x - 4, this.field.width + 4);
	}
	getHint() {
		if( this.overStar() ) return this.isKept() ? Lang.FAVORITE_FORGET : Lang.FAVORITE_KEEP;
		if( !this.overField() ) return null;
		const missing = this.missing();
		return missing.length > 0 ? Lang.FAVORITE_MISSING + names(missing) : names(this.hand);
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
		if( this.overStar() ) this.keep( this.isKept() ? null : this.current() );
		else if( this.overField() && this.missing().length == 0 ) this.select();
	}
	keep(hand) {
		Codec.load(Main.domain + "/favorite", { _cards:hand }, () => {
			this.hand = hand;
			this.maj();
		});
	}
	select() {
		const b = Browser.me;
		for (const hc of b.hand.slice()) {
			hc.insertInPool();
			if( !hc.leave ) b.incMojoTotal( -hc.card.mojo );
		}
		b.nav.maj();
		for (const type of this.hand) b.nav.selectSlot( b.nav.slots.find(slot => slot.card.type == type) );
		// Celles qui étaient loin dans la liste partent du bord de l'écran
		for (const hc of b.hand) {
			hc.x = Num.mm(-60, hc.x, Cs.mcw + 60);
			hc.moveToHand();
		}
	}
}
