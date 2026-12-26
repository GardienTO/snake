import { Game } from '../Game.js';
import { Fruit } from '../Fruit.js';
import { Stage } from '../Stage.js';
import { Part } from '../Part.js';
import { Gfx } from '../Gfx.js';
import { Fx } from '../Fx.js';

export class Wotp extends Fx {
	static GRAVEYARD = [];

	construct() {
		super.construct();
		if ( Wotp.GRAVEYARD.length == 0 ) this.kill();
	}

	update() {
		super.update();

		if ( Game.me.gtimer % 6 > 0 || Game.me.fruits.length > 100 ) return;

		const fr = Fruit.get(Wotp.GRAVEYARD.pop());
		fr.specialSpawn();
		fr.light = true;
		let p = Stage.me.getRandomPos(20, 40);
		fr.setPos(p.x, p.y);

		if ( Wotp.GRAVEYARD.length == 0 ) this.kill();

		p = Part.get();
		p.sprite.setAlign(0.5, 0.8);
		p.sprite.setAnim( Gfx.fx.getAnim("wisp") );
		Stage.me.dm.add(p.sprite, Stage.DP_FX);
		p.x = fr.x;
		p.y = fr.y+4;
		p.timer = 40;
		p.fadeType = 2;
		p.fadeLimit = 20;
	}
}
