import { Browser } from '../Browser.js';
import { Card } from '../Card.js';
import { Tween2 } from '../../mt/Lib.js';
import { MojoBox } from './MojoBox.js';
import { Cs } from '../Cs.js';
import { fields, int, remove } from '../../common/compat.js';
import { Game } from '../Game.js';
import { Sprite } from '../../flash/index.js';

export class HandCard extends Sprite {
	static {
		fields(this, {
			data: null,
			id: 0,
			card: null,
			tween: null,
			coef: NaN,
			spc: NaN,
			onDest: null,
			leave: false,
			sleep: null,
		});
	}

	static SPEED = 16;

	construct(d) {
		super.construct();
		this.data = d;
		this.id = Browser.me.getHandTotal();
		Browser.me.hand.push(this);

		this.leave = false;

		this.card = new Card(this.data._type);
		this.card.shade.visible = false;
		this.addChild(this.card.sprite);
		this.card.flipIn();
		this.card.coef = 1;
		Browser.me.dm.add(this, Browser.DP_CARDS);
	}

	update() {
		if( this.sleep != null ) {
			this.sleep--;
			if( this.sleep <= 0 ) {
				this.sleep = null;
				this.visible = true;
			}

			return;
		}
		if( this.tween != null ) {
			this.coef = Math.min(this.coef + this.spc, 1);
			const p = this.tween.getPos(this.coef);
			this.x = p.x;
			this.y = p.y;
			if( this.coef == 1 ) {
				if( this.onDest != null ) this.onDest();
				this.tween = null;
			}
		}

		this.card.update();
	}
	setSleep(n) {
		this.sleep = n;
		this.visible = false;
	}

	moveTo(ex, ey) {
		const dx = ex - this.x;
		const dy = ey - this.y;
		const dist = Math.sqrt(dx * dx + dy * dy);
		this.tween = new Tween2( this.x, this.y, ex, ey );
		this.coef = 0;
		this.spc = HandCard.SPEED / dist;
	}
	moveToHand() {
		const by = Browser.me.getHandY() + Card.HEIGHT * 0.5;
		let mx = 0;
		if( Browser.me.mojoBox.visible ) mx += MojoBox.WIDTH;

		const max = Browser.me.getHandTotal();
		let ec = 3;
		let ww = max * Card.WIDTH + (max - 1) * ec + mx;

		if( ww > Cs.mcw ) {
			const dif = ww - Cs.mcw;
			ec -= Math.ceil(dif / (max - 1));
			ww = max * Card.WIDTH + (max - 1) * ec + mx;
		}

		const bx = (Cs.mcw - ww) * 0.5;

		this.moveTo( int( mx+bx+(this.id+0.5)*(Card.WIDTH+ec)), by );
	}
	moveToGamePos() {
		this.card.id = this.id;
		this.card.flipOut();
		const p = Game.getCardPos(this.id);
		this.moveTo(p.x, p.y);
	}

	insertInPool() {
		Browser.me.nav.add(this.data);

		this.kill();
	}

	kill() {
		remove(Browser.me.hand, this);
		remove(Browser.me.handCards, this);
		this.parent.removeChild(this);
	}
}
