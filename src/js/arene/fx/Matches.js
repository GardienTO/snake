import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { Stage } from '../Stage.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Matches extends Fx{
	static {
		fields(this, {
			timer: 0,
		});
	}

	construct( ) {
		super.construct();
		this.timer = 90;
		if ( Game.me.have(CardType.ZIPPO) ) this.timer *= 2;
	}

	update() {
		if( this.sn.dead) {
			this.kill();
			return;
		}

		if( Game.me.gtimer % 10 == 0 ) {
			const q = this.sn.cut( 8 );
			q.setBurn();
		}

		const ring = this.sn.getRingData(this.sn.length).ring;
		const ec = 8;
		const p = Stage.me.getPart("miniflame");
		p.x = ring.x + (Math.random() - 0.5) * ec;
		p.y = ring.y + (Math.random() - 0.5) * ec;
		p.weight = -0.1;

		if( this.timer-- == 0 ) this.kill();
	}
}
