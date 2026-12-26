import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { Tween2 } from '../../mt/Lib.js';
import { Snk } from '../../common/Snk.js';
import { fields, random, remove } from '../../common/compat.js';
import { BlendMode, GlowFilter } from '../../flash/index.js';
import { Fx } from '../Fx.js';

export class MagicHat extends Fx{
	static {
		fields(this, {
			fruits: null,
		});
	}

	construct() {
		super.construct();

		let ex = Stage.me.width >> 1;
		let ey = Stage.me.height >> 1;

		const chaos = 10;
		this.fruits = [];
		for (const fr of Game.me.fruits) {
			ex += Game.me.seed.random(chaos * 2) - chaos;
			ey += Game.me.seed.random(chaos * 2) - chaos;
			const tw = new Tween2(fr.x, fr.y, ex, ey);
			const dx = ex - fr.x;
			const dy = ey - fr.y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			this.fruits.push( { fr:fr, fid:fr.initId, tw:tw, c:0.0, spc:Math.min(0.2,7/dist)*(0.8+Game.me.seed.rand()*0.2), z:12+dist/5 } );
		}
	}

	update() {
		const a = this.fruits.slice();
		for (const o of a) {
			o.c = Math.min(o.c+o.spc,1);
			const p = o.tw.getPos(o.c);
			const z = -Snk.sin(o.c * 3.14) * o.z;

			if( o.fr.initId != o.fid ) {
				remove(this.fruits, o);
				continue;
			}

			o.fr.setPos( p.x, p.y, z );

			if( o.c == 1 ) {
				o.fr.sprite.filters = [];
				remove(this.fruits, o);
				continue;
			}

			if( Game.me.gtimer % 2 == 0 ) o.fr.fxShade(0xAA00AA);

			for (let i = 0; i < 2; i++){
				const p = Stage.me.getPart("spark_dust");
				p.sprite.anim.loop = true;
				p.sprite.anim.gotoRandom();
				p.x = o.fr.sprite.x + random(13)-7;
				p.y = o.fr.sprite.y + random(13)-7;
				p.timer = 15;
				p.sprite.filters = [ new GlowFilter(0xFF00FF, 1, 4, 4, 2) ];
				p.sprite.blendMode = BlendMode.ADD;
			}

			const pow = Math.abs(Snk.sin(o.c * 3.14));
			o.fr.sprite.filters = [
				new GlowFilter(0xFFFFFF, pow, 2, 2, 10),
			];
		}

		if( this.fruits.length == 0 ) this.kill();
	}
}
