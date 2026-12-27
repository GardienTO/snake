import { Sprite, host } from '../../flash/index.js';
import { Browser } from '../Browser.js';
import { Cs } from '../Cs.js';
import { DateTools, Obj, bind, fields, int, remove } from '../../common/compat.js';
import { Card } from '../Card.js';
import { Lang } from '../../common/Lang.js';
import { HandCard } from './HandCard.js';
import { CardType } from '../../common/CardType.js';
import { Num } from '../../mt/Lib.js';

export class Nav extends Obj {
	static {
		fields(this, {
			slots: null,
			scroll: null,
			vx: NaN,
			width: null,
			root: null,
			active: false,
			selection: null,
			dragged: null,
		});
	}

	static HEIGHT = 72;

	construct() {
		this.root = new Sprite();
		Browser.me.dm.add(this.root, 1);

		this.slots = [];
		this.vx = 0;

		this.scroll = new Sprite();
		this.scroll.mouseEnabled = false;
		this.root.addChild(this.scroll);
	}

	set(data) {
		while(this.slots.length > 0) {
			const sl = this.slots.pop();
			sl.card.sprite.parent.removeChild(sl.card.sprite);
		}
		data.sort(bind(this, this.sortDataCard));

		for (const o of data) this.add(o,false);

		this.maj();
	}
	sortDataCard(a, b) {
		if( a._available ) return 1;
		return -1;
	}

	maj() {
		this.width = null;
		this.slots.sort(bind(this, this.sortId));

		const a = this.slots.slice();
		a.sort(bind(this, this.sortSlotByCost));
		const ec = 3;
		let ma = (Cs.mcw - ((a.length * Card.WIDTH) + ((a.length - 1) * 3)))*0.5;
		ma = int(Math.max( 0, ma ));
		let id = 0;
		for (const slot of a) {
			const card = slot.card;
			slot.tx = 24 + ma + id * (Card.WIDTH+ec);
			if( slot.teleport ) {
				slot.card.sprite.x = slot.tx;
				slot.teleport = false;
			}
			card.sprite.y = Nav.HEIGHT * 0.5;
			card.flipIn();
			card.coef = 1;

			const data = slot.datas[slot.datas.length - 1];
			slot.available = data._available;

			slot.locked = Browser.me.isTraining() && card.type != CardType.TRAINING;
			if( !slot.available || slot.locked ) slot.card.displayChrono();
			else slot.card.removeChrono();

			slot.card.displayCopies(slot.datas.length);

			id++;
		}
	}
	sortId(a,b) {
		if( a.card.type < b.card.type ) return -1;
		return 1;
	}

	getSlot(o) {
		for (const slot of this.slots) if( slot.card.type == o._type ) return slot;

		const card = new Card( o._type );
		const slot = { card:card, c:0.0, tx:null, teleport:true, available:false, locked:false, datas:[] };
		card.shade.visible = false;

		this.scroll.addChild(card.sprite);
		this.slots.push(slot);
		return slot;
	}
	add(o,domaj = true) {
		const slot = this.getSlot(o);
		slot.datas.push(o);
		if(domaj)this.maj();
		return slot;
	}
	remove(o) {
		const slot = this.getSlot(o);
		remove(slot.datas, o);
		if(slot.datas.length == 0) {
			this.scroll.removeChild(slot.card.sprite);
			remove(this.slots, slot);
		}
		this.maj();
	}
	getSlotPos(o) {
		const slot = this.add(o);
		const x = slot.card.sprite.x;
		const y = slot.card.sprite.y;
		this.remove(o);
		return { x:this.scroll.x + x, y:this.scroll.y + y };
	}

	sortSlotById(a, b) {
		const na = a.card.type;
		const nb = b.card.type;
		if( na < nb ) return -1;
		return 1;
	}
	sortSlotByCost(a, b) {
		const na = a.card.data.mojo*1000 + a.card.type;
		const nb = b.card.data.mojo*1000 + b.card.type;
		if( na > nb ) return -1;
		if( na < nb ) return 1;
		return this.sortSlotById(a, b);
	}

	click() {
		if( this.dragged?.far ) return;
		if( !this.active || this.selection==null || !this.selection.available || !Browser.me.mojoBox.visible ) return;
		this.selectSlot(this.selection);
	}
	selectSlot(slot) {
		if( slot.locked ) {
			Browser.me.displayHint( Lang.BROWSER_TRAINING, 1, true );
			return;
		}
		const hmax = Browser.me.getHandMax();
		// Essai remplace la main, même pleine
		if( Browser.me.getHandTotal() >= hmax && slot.card.type != CardType.TRAINING ) {
			let str = Lang.BROWSER_HAND_LIMIT;
			str = str.replaceAll("%0", String(hmax));
			Browser.me.displayHint( str, 1, true );
			return;
		}
		if( slot.card.data.multi == null ) {
			for (const hc of Browser.me.hand) if(hc.card.type == slot.card.type ) {
				Browser.me.displayHint( Lang.BROWSER_MULTI_LIMIT, 1, true );
				return;
			}
		}

		const data = slot.datas[slot.datas.length - 1] ;
		this.remove(data);

		const handCard = new HandCard( data );
		handCard.x = this.scroll.x + slot.card.sprite.x;
		handCard.y = this.root.y + this.scroll.y + slot.card.sprite.y;
		Browser.me.addCard( handCard );
	}
	update() {
		const ym = this.root.mouseY * 0.5;
		this.active = ym >= 0 && ym < Nav.HEIGHT;

		this.updateScroll();

		for (const slot of this.slots) {
			if( slot.tx != null ) {
				this.width = null;
				const dx = slot.tx - slot.card.sprite.x;
				slot.card.sprite.x += dx * 0.5;
				if( Math.abs(dx) < 2 ) {
					slot.card.sprite.x = slot.tx;
					slot.tx = null;
				}
			}
			// Hors de l'écran, une carte n'est pas dessinée
			slot.card.sprite.visible = Math.abs(this.scroll.x + slot.card.sprite.x - Cs.mcw * 0.5) < Cs.mcw * 0.5 + Card.WIDTH * 2;
		}

		if( !this.active ) {
			this.unselect();
			return;
		}

		let sel = null;
		for (const slot of this.slots) {
			const dx = slot.card.sprite.x - (this.scroll.mouseX-this.scroll.x) * 0.5;
			if( Math.abs(dx) < Card.WIDTH*0.5 ) sel = slot;
		}
		if( sel != this.selection ) {
			this.unselect();
			this.select(sel);
		}
	}
	// Au doigt, la liste suit le doigt et glisse encore un peu une fois lâchée
	drag() {
		const x = this.root.mouseX * 0.5;
		if( !host.touch.guide ) {
			if( this.dragged != null ) this.dragged.held = false;
			this.vx *= 0.9;
			return;
		}
		if( !this.dragged?.held ) this.dragged = { held:true, start:x, last:x, far:false };
		const d = this.dragged;
		this.vx = this.active ? x - d.last : 0;
		d.last = x;
		if( Math.abs(x - d.start) > 6 ) d.far = true;
	}
	aim() {
		const xm = this.root.mouseX * 0.5;

		let dx = xm - Cs.mcw * 0.5;
		const lim = 80;

		let sens = dx / Math.abs(dx);
		if( dx == 0 ) sens = 1;

		dx = Math.max(0, Math.abs(dx) - lim)*sens;

		let tvx = 0.0;
		if( this.active ) tvx = -dx * 0.3;
		this.vx = tvx;
	}
	updateScroll() {
		if( host.touch.on ) this.drag();
		else this.aim();

		// Mesurer les 131 cartes coûte cher : seulement quand elles ont bougé
		this.width ??= this.scroll.width;
		this.scroll.x = Num.mm(Cs.mcw-(this.width+4), this.scroll.x + this.vx, 0 );
		this.scroll.x = int(this.scroll.x);

		this.scroll.filters = [];
	}
	formatTime(n) {
		const d = DateTools.parse(n);
		let min = String(d.minutes);
		let sec = String(d.seconds);
		while( min.length < 2 ) min = "0" + min;
		while( sec.length < 2 ) sec = "0" + sec;
		return d.hours + ":" + min + ":" + sec;
	}

	unselect() {
		if( this.selection == null ) return;
		this.selection.card.fxOut();
		Browser.me.removeHint();
		this.selection = null;
	}
	select(slot) {
		this.selection = slot;
		if( this.selection == null ) return;
		if( !slot.available ) {
			Browser.me.displayNotAvailable();
			return;
		}
		if( slot.locked ) {
			Browser.me.displayHint( Lang.BROWSER_TRAINING, 0.5 );
			return;
		}

		this.selection.card.fxOver();
		Browser.me.displayHint(this.selection.card.getDesc());
	}
}
