import { BitmapData } from '../flash/index.js';
import { Store } from '../pix/index.js';
import { Vig } from './Vig.js';
import { Obj } from '../common/compat.js';

class GfxFruits extends BitmapData {
	static IMAGE = 'fruits';
}
class GfxBg extends BitmapData {
	static IMAGE = 'fruit_bg';
}

export class Gfx extends Obj {
	static BLACK = 4278190080;
	static WHITE = 4294967295;
	static BLUE = 4283267837;
	static DARK_BLUE = 4284492967;

	static bg = null;
	static fruits = null;

	static textures = null;

	static init() {
		let bmp = new GfxFruits(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE );
		Gfx.fruits = new Store(bmp);
		Gfx.fruits.addIndex("main");
		Gfx.fruits.slice(0, 0, 32, 32, 20, 16);

		bmp = new GfxBg(0, 0);
		Gfx.bg = new Store(bmp);
		Gfx.bg.addIndex("main");
		Gfx.bg.slice(0, 0, Vig.WIDTH, Vig.HEIGHT);

		Gfx.bg.addIndex("arrow");
		Gfx.bg.slice(0,Vig.HEIGHT, 21, 12, 6);
	}

	static makeTransp( bmp, color ) {
		for (let x = 0, xMax = bmp.width; x < xMax; x++) {
			for (let y = 0, yMax = bmp.height; y < yMax; y++) {
				if ( bmp.getPixel32(x, y) == color ) {
					bmp.setPixel32(x, y, 0 );
				}
			}
		}
	}
	static replaceCol( bmp, a, b ) {
		for (let x = 0, xMax = bmp.width; x < xMax; x++) {
			for (let y = 0, yMax = bmp.height; y < yMax; y++) {
				if ( bmp.getPixel32(x, y) == a ) {
					bmp.setPixel32(x, y, b );
				}
			}
		}
		return bmp;
	}
}
