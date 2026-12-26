import { BitmapData, Point } from '../flash/index.js';
import { DecodeBitmap, Obj, int } from '../common/compat.js';
import { Store } from '../pix/index.js';
import { Data } from '../common/Data.js';
import { Vig } from './Vig.js';

class GfxArts extends BitmapData {
	static IMAGE = 'arts';
}
class GfxBg extends BitmapData {
	static IMAGE = 'score_bg';
}
class GfxPal extends BitmapData {
	static IMAGE = 'palette';
}

export class Gfx extends Obj {
	static BLACK = 4278190080;
	static WHITE = 4294967295;
	static BLUE = 4283267837;
	static DARK_BLUE = 4284492967;

	static bg = null;
	static arts = null;

	static textures = null;

	static init() {
		Gfx.initPal();

		let bmp = new GfxArts(0, 0);
		DecodeBitmap.run(bmp);
		Gfx.arts = new Store(bmp);
		const ww = 10;
		const hh = Math.ceil(Data.getCardMax() / ww);
		Gfx.arts.slice(0, 0, 37, 43, ww, hh);

		bmp = new GfxBg(0, 0);
		bmp.threshold(bmp, bmp.rect, new Point(0, 0), "==", 0xFFFF00FF, 0x00FFFFFF );
		Gfx.bg = new Store(bmp);
		Gfx.bg.slice(0, 0, 40, Vig.HEIGHT);
		Gfx.bg.slice(0, 22, 20, 20, 2);
		Gfx.bg.slice(40, 22, 20, 22, 2);
		Gfx.bg.slice(40, 22, 20, 22, 2);

		Gfx.bg.addIndex("but_replay");
		Gfx.bg.slice(40, 0, 20, 22, 2);

		Gfx.bg.addIndex("but_scroll");
		Gfx.bg.slice(80, 0, 44, 44, 3);

		Gfx.bg.addIndex("but_scroll_fast");
		Gfx.bg.slice(0, 44, 44, 20, 3);

		Gfx.bg.addIndex("prize");
		Gfx.bg.slice(220, 0, 20,20, 2, 2);
	}

	static pal = null;
	static initPal() {
		const bmp = new GfxPal(0, 0);
		const b = [];
		const size = 10;
		const patch = 4;
		for (let i = 0; i < 100; i++) {
			const x = (i % size) * patch;
			const y = int(i / size) * patch;
			const col = bmp.getPixel( x, y );
			b.push(col);
		}
		const a = [
			"green_0", "green_1", "green_2", "red_0", "red_1", "red_2","or_0","or_1","or_2","or_3",
			"snake_0","snake_1","snake_2","blue_0","blue_1","blue_2",
		];
		Gfx.pal = new Map();
		for (let i = 0, iMax = a.length; i < iMax; i++) {
			const label = a[i];
			Gfx.pal.set(label, b[i]);
		}
	}
	static col(key) {
		return Gfx.pal.get(key);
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
