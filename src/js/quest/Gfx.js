import { GfxCard } from '../common/GfxCard.js';
import { BitmapData } from '../flash/index.js';
import { Store } from '../pix/index.js';
import { Vig } from './Main.js';
import { Obj, int } from '../common/compat.js';

class GfxPal extends BitmapData {
	static IMAGE = 'palette';
}

class GfxMain extends BitmapData {
	static IMAGE = 'main';
}
class GfxBg extends BitmapData {
	static IMAGE = 'quest_gfx';
}

export class Gfx extends Obj {
	static BLACK = 4278190080;
	static WHITE = 4294967295;
	static BLUE = 4283267837;
	static DARK_BLUE = 4284492967;

	static main = null;
	static bg = null;

	static textures = null;

	static init() {
		Gfx.initPal();

		let bmp = new GfxBg(0,0);
		Gfx.bg = new Store(bmp);
		Gfx.bg.slice(0, 0, Vig.WIDTH, Vig.HEIGHT, 2);

		bmp = new GfxMain(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE);
		Gfx.main = GfxCard.sheet = new Store(bmp);
		Gfx.main.addIndex("cards");
		Gfx.main.slice(0, 0, 43, 62, 2);
		Gfx.main.addIndex("icon_play");
		Gfx.main.slice(88, 72, 8, 8, 2);
		Gfx.main.addIndex("token");
		Gfx.main.slice(16, 96, 9, 9);
		Gfx.main.addIndex("icon_flash");
		Gfx.main.slice(128, 72, 8, 8 );
		Gfx.main.addIndex("icon_freq");
		Gfx.main.slice(136, 72, 3, 3, 3 );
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
	static col(key) {
		return Gfx.pal.get(key);
	}
}
