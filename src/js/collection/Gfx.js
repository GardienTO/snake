import { GfxCard } from '../common/GfxCard.js';
import { BitmapData } from '../flash/index.js';
import { Store } from '../pix/index.js';
import { Obj, int } from '../common/compat.js';
import { Col } from '../mt/Lib.js';

class GfxPal extends BitmapData {
	static IMAGE = 'palette';
}
class GfxMain extends BitmapData {
	static IMAGE = 'main';
}
class GfxCollection extends BitmapData {
	static IMAGE = 'collection';
}

export class Gfx extends Obj {
	static BLACK = 4278190080;
	static WHITE = 4294967295;
	static BLUE = 4283267837;
	static DARK_BLUE = 4284492967;

	static main = null;
	static collection = null;

	static textures = null;

	static init() {
		Gfx.initPal();

		let bmp = new GfxCollection(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE);
		Gfx.collection = new Store(bmp);
		Gfx.collection.addIndex("section_bg");
		Gfx.collection.slice(0, 0, 70, 70);
		Gfx.collection.addIndex("section_bg_small");
		Gfx.collection.slice(145, 0, 52, 52);

		Gfx.collection.addIndex("section_icons");
		Gfx.collection.slice(70, 0, 43, 36);
		Gfx.collection.slice(113, 0, 32, 36);
		Gfx.collection.slice(70, 36, 44, 22);
		Gfx.collection.slice(0, 0, 39, 30);
		Gfx.collection.addIndex("ticket");
		Gfx.collection.slice(70, 58, 12, 8);
		Gfx.collection.addIndex("perso");
		Gfx.collection.slice(0, 70, 104, 125);
		Gfx.collection.slice(104, 70, 108, 125);
		Gfx.collection.slice(212, 70, 99, 125);
		Gfx.collection.addIndex("arrow");
		Gfx.collection.slice(82, 58, 12, 12);

		bmp = new GfxMain(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE);
		Gfx.main = GfxCard.sheet = new Store(bmp);
		Gfx.main.addIndex("cards");
		Gfx.main.slice(0, 0, 43, 62, 2);
		Gfx.main.addIndex("icon_play");
		Gfx.main.slice(88, 72, 8, 8, 2);
		Gfx.main.addIndex("icon_flash");
		Gfx.main.slice(128, 72, 8, 8 );

		Gfx.main.addIndex("icon_freq");
		Gfx.main.slice(136, 72, 3, 3, 3 );

		Gfx.main.addIndex("token");
		Gfx.main.slice(16, 96, 9, 9);

		Gfx.main.addIndex("loading_bar");
		Gfx.main.slice(64, 80, 60, 5, 1, 5);
		Gfx.main.addAnim("loading_bar", [0, 1, 2, 3, 4], [2]);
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
			"snake_0","snake_1","snake_2",
		];
		Gfx.pal = new Map();
		for (let i = 0, iMax = a.length; i < iMax; i++) {
			const label = a[i];
			Gfx.pal.set(label, b[i]);
		}
	}
	static col(key, inc = 0) {
		if( inc == 0 ) return Gfx.pal.get(key);
		return Col.brighten(Gfx.pal.get(key), inc);
	}
}
