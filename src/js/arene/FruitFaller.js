import { DepthManager } from '../mt/DepthManager.js';
import { Bitmap, BitmapData, GlowFilter, Matrix, Sprite } from '../flash/index.js';
import { Game } from './Game.js';
import { CardType } from '../common/CardType.js';
import { fields, int, random, remove } from '../common/compat.js';
import { Col } from '../mt/Lib.js';
import { PixSprite } from '../pix/index.js';
import { DFruit } from '../common/DFruit.js';
import { Gfx } from './Gfx.js';
import { Cs } from './Cs.js';

export class FruitFaller extends Sprite {
	static {
		fields(this, {
			ww: 0,
			hh: 0,
			fl: null,
			stop: 0,
			fruits: null,
			board: null,
			menu: null,
			dm: null,
		});
	}

	construct(w, h) {
		this.ww = w;
		this.hh = h;
		super.construct();
		this.stop = -10;
		this.dm = new DepthManager(this);

		this.board = new Bitmap( );
		this.board.bitmapData = new BitmapData(this.ww, this.hh, true, 0);
		this.dm.add(this.board,1);

		this.fruits = [];

		this.fl = null;
		if( Game.me.have(CardType.POTION_PINK) && Game.me.have(CardType.REGLISSE) ) this.fl = new GlowFilter(0, 0.02, 2, 2, 4);

		if( this.fl != null ) this.board.filters = [this.fl];
	}

	update() {
		if( this.stop > 40 ) return;

		if(Game.me.mtimer%6==0 ) this.spawnFruit();

		this.stop += 2;

		const a = this.fruits.slice();
		for (const fr of a) {
			fr.y += fr.speed;
			fr.sp.y = fr.y;
			fr.life++;
			if( fr.life > 5 ) this.stop--;
			if( fr.sp.y > this.hh || this.hit(fr.sp.x, fr.sp.y) ) {
				const bmp = this.board.bitmapData.clone();
				const m = new Matrix();
				m.translate(fr.sp.x, fr.sp.y);
				this.board.bitmapData.draw(fr.sp, m);
				this.board.bitmapData.draw(bmp);
				bmp.dispose();
				remove(this.fruits, fr);
				this.removeChild(fr.sp);
			}
		}
		if( this.stop < 0 ) this.stop = 0;
	}

	hit(x,y) {
		const px = int(x);
		const py = int(y);
		const col = this.board.bitmapData.getPixel32(px, py);
		const o = Col.colToObj32(col);
		return o.a > 0;
	}

	spawnFruit() {
		const sp = new PixSprite();
		let fid = random(DFruit.MAX);
		if( this.menu != null ) fid = this.menu[random(this.menu.length)];
		sp.drawFrame(Gfx.fruits.get(fid));
		sp.x = random(Cs.mcw);
		sp.y = -32;
		this.dm.add(sp, 0);
		this.fruits.push( { sp:sp, speed:0.5 + Math.random(), y: -16.0, life:0 } );

		if( this.fl != null ) sp.filters = [this.fl];
	}
}
