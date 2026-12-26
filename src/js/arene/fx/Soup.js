import { Part } from '../Part.js';
import { Stage } from '../Stage.js';
import { Gfx } from '../Gfx.js';
import { Game } from '../Game.js';
import { FruitJumpTo } from './FruitJumpTo.js';
import { fields } from '../../common/compat.js';
import { ShockWave } from '../../mt/fx/ShockWave.js';
import { Fx } from '../Fx.js';

export class Soup extends Fx {
	static {
		fields(this, {
			timer: 0,
			step: 0,
			plate: null,
			sprite: null,
			max: 0,
			todo: null,
		});
	}

	construct() {
		super.construct();

		this.step = 0;
		this.timer = 0 ;

		this.plate = Part.get();
		Stage.me.dm.add(this.plate.sprite, Stage.DP_FRUITS);
		this.plate.sprite.setAnim(Gfx.fx.getAnim("soup"));

		const p = Stage.me.getRandomPos(60, 20);

		this.plate.setPos(p.x,p.y, -20);

		this.plate.weight = 0.2;
		this.plate.frictBounceZ = 0.5;

		this.plate.dropShade(true);
	}

	update() {
		super.update();
		this.timer++;
		switch(this.step) {
			case 0:
				if ( this.timer > 36 ) {
					this.step++;
					this.todo = Game.me.fruits.slice();
				}
				break;
			case 1: {
				const fr = this.todo.pop();
				if ( !fr.death && !fr.dummy ) {
					const e = new FruitJumpTo( fr, this.plate.x, this.plate.y);
					e.onFinish = this.add.bind(this, fr);
					fr.timer += 200;
					fr.edible = false;
				}
				if ( this.todo.length == 0 ) {
					this.timer = 0;
					this.step++;
				}
				break;
			}

			case 2:
				if ( this.timer > 50 ) {
					this.plate.kill();
					const e = new ShockWave(32, 64, 0.1);
					e.setPos(this.plate.x, this.plate.y);
					Stage.me.dm.add(e.root, Stage.DP_UNDER_FX);
					this.kill();
				}
				break;
		}
	}

	add(fr) {
		fr.kill();
		Game.me.incFrutipower(1.5);
	}
}
