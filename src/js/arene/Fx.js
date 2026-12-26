import { Game } from './Game.js';
import { Stage } from './Stage.js';
import { Obj, fields, remove } from '../common/compat.js';

export class Fx extends Obj
{
	static {
		fields(this, {
			sn: null,
			stg: null,
			onFinish: null,
		});
	}

	construct() {
		this.sn = Game.me.snake;
		this.stg = Stage.me;
		Game.me.effects.push(this);
	}
	update() {
	}
	kill() {
		remove(Game.me.effects, this);
		if ( this.onFinish != null ) this.onFinish();
	}
}
