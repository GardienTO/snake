import { Game } from '../Game.js';
import { FTag } from '../../common/Protocol.js';
import { Fruit } from '../Fruit.js';
import { Volt } from './Volt.js';
import { FxFlash } from './Flash.js';
import { Element } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { ColorTransform, Matrix } from '../../flash/index.js';
import { random } from '../../common/compat.js';
import { BloodDrop } from '../part/BloodDrop.js';
import { Col } from '../../mt/Lib.js';
import { Snk } from '../../common/Snk.js';
import { Fx } from '../Fx.js';

export class Dijonctours extends Fx {
	construct() {
		super.construct();

		const a = Game.me.fruits.slice();

		for (const fr of a) {
			const rank = Game.me.getRandomFruitRank();
			if( fr.has(FTag.Shit) ) {
				this.burstShit(fr);
				continue;
			}
			const nfr = Fruit.get(rank);
			nfr.setPos( fr.x, fr.y, fr.z );
			nfr.launch(Game.me.seed.rand() * 6.28, Game.me.seed.rand(), -(Game.me.seed.rand() + 1.5));
			const ray = 16;
			new Volt(nfr.sprite, ray, ray, 0.05 );
			new FxFlash(nfr.sprite, 0.1);
			fr.kill();
		}
		this.kill();
	}

	burstShit(fr) {
		fr.kill();

		let sc = 1 + Math.random() * 0.5;
		sc = 1;

		const p = new Element();
		p.drawFrame(Gfx.fx.get(0, "blood"));
		p.x = fr.x;
		p.y = fr.y;
		Stage.me.ground.addChild(p);
		const bmp = Stage.me.gore.bitmapData;
		const m = new Matrix();
		const mx = random(2)*2-1;
		const my = random(2)*2-1;
		m.scale(sc*mx, sc*my);
		m.translate(p.x, p.y);
		bmp.draw(p, m, new ColorTransform(0,0,0,1,90+random(40),50+random(30),0) );
		p.kill();
		Stage.me.renderBg(p.getBounds(Stage.me.bg));

		const max = 8;
		for (let i = 0, iMax = max; i < iMax; i++) {
			const a = 6.28 * i / max;
			const sp = Math.random() * 2.5;
			const p = BloodDrop.get();
			p.setColor(Col.shuffle(0x887700,30));
			p.x = fr.x;
			p.y = fr.y;
			p.vx = Snk.cos(a) * sp;
			p.vy = Snk.sin(a) * sp;
			p.vz = -(1+Math.random()*2);
		}
	}
}
