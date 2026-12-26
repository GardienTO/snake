import { fields, int } from '../../common/compat.js';
import { Fruit } from '../Fruit.js';
import { FTag } from '../../common/Protocol.js';
import { Game } from '../Game.js';
import { Arr } from '../../mt/Lib.js';
import { Fx } from '../Fx.js';

export class Bell extends Fx {
	static {
		fields(this, {
			green: null,
			timer: 0,
		});
	}
	static EC = 14;

	construct() {
		super.construct();
		this.timer = int(this.sn.length / (3 * Bell.EC));

		this.green = [];
		for (let rank = 0; rank < 160; rank++) {
			const data = Fruit.getData(rank);
			if( data.tags.includes(FTag.Green) && Game.me.seed.random(data.freq) == 0 ) this.green.push(rank);
		}
		Arr.shuffle(this.green,Game.me.seed);
	}

	update() {
		super.update();

		if( Game.me.gtimer % 3 != 0 ) return;

		if( this.sn.length > 20 ) {
			const rank = this.green.pop();
			this.green.unshift(rank);
			const pos = this.sn.getRingData(this.sn.length).ring;
			const fruit = Fruit.get(rank);
			fruit.x = pos.x;
			fruit.y = pos.y;
			fruit.specialSpawn();
			this.sn.length -= Bell.EC;
		}

		if(this.timer-- == 0) this.kill();
	}
}
