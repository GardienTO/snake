import { GfxCard } from '../common/GfxCard.js';
import { BitmapData, Point } from '../flash/index.js';
import { Font, Store } from '../pix/index.js';
import { Cs } from './Cs.js';
import { Nav } from './browser/Nav.js';
import { Obj, int } from '../common/compat.js';

class GfxMain extends BitmapData {
	static IMAGE = 'main';
}
class GfxFruits extends BitmapData {
	static IMAGE = 'fruits';
}
class GfxFx extends BitmapData {
	static IMAGE = 'fx';
}
class GfxFont extends BitmapData {
	static IMAGE = 'font';
}
class GfxPal extends BitmapData {
	static IMAGE = 'palette';
}
class GfxBg extends BitmapData {
	static IMAGE = 'bg';
}
class GfxBonus extends BitmapData {
	static IMAGE = 'bonus';
}
class GfxBrowser extends BitmapData {
	static IMAGE = 'browser';
}
class GfxBrowserFront extends BitmapData {
	static IMAGE = 'browser_front';
}
class GfxTilesColor extends BitmapData {
	static IMAGE = 'tiles_color';
}
class GfxTilesGrey extends BitmapData {
	static IMAGE = 'tiles_grey';
}

export class Gfx extends Obj {
	static BLACK = 4278190080;
	static WHITE = 4294967295;
	static BLUE = 4283267837;
	static DARK_BLUE = 4284492967;

	static bg = null;
	static main = null;
	static fruits = null;
	static bonus = null;
	static fx = null;
	static browser = null;
	static browserFront = null;
	static tilesColor = null;
	static tilesGrey = null;

	static fontA = null;
	static fontB = null;
	static fontC = null;
	static fontD = null;

	static bmpFx = null;

	static textures = null;

	static init() {
		let bmp = new GfxFruits(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE );
		Gfx.fruits = new Store(bmp);
		Gfx.fruits.addIndex("main");
		Gfx.fruits.slice(0, 0, 32,32, 20, 16);

		bmp = new GfxBonus(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE );
		Gfx.bonus = new Store(bmp);
		Gfx.bonus.addIndex("main");
		Gfx.bonus.slice(0, 0, 32, 32, 6, 6);

		Gfx.initMain();

		Gfx.initFx();

		bmp = new GfxFont(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE );
		Gfx.fontA = new Font(bmp,10,14, 0, 0, 11, 1);
		Gfx.fontB = new Font(bmp, 10, 14 , 0, 14, 11, 1);
		Gfx.fontC = new Font(bmp, 8, 10, 0, 28);
		Gfx.fontD = new Font(bmp, 5, 7, 0, 58, 10, 1);
		const a = [Gfx.fontA, Gfx.fontB];
		for (const font of a) {
			font.setSpecialChar("-", 10);
		}

		bmp = new GfxBg(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE );
		Gfx.bg = new Store(bmp);
		Gfx.bg.slice(0, 0, 288, 176);

		bmp = new GfxBrowser(0, 0) ;
		Gfx.browser = new Store(bmp);
		Gfx.browser.slice(0, 0, Cs.mcw, Cs.mch);

		bmp = new GfxBrowserFront(0, 0);
		Gfx.makeTransp(bmp, Gfx.WHITE );
		Gfx.browserFront = new Store(bmp);
		Gfx.browserFront.slice(0, 0, Cs.mcw, Nav.HEIGHT );
		Gfx.browserFront.slice(0, Nav.HEIGHT, Cs.mcw, Cs.mch-Nav.HEIGHT );

		Gfx.makeTransp(bmp, Gfx.WHITE );

		bmp = new GfxTilesColor(0, 0);
		Gfx.tilesColor = new Store(bmp);
		Gfx.tilesColor.slice(0, 0, 16, 16, 16, 8);
		bmp = new GfxTilesGrey(0, 0);
		Gfx.tilesGrey = new Store(bmp);
		Gfx.tilesGrey.slice(0, 0, 16, 16, 16, 8);

		Gfx.initPal();
	}
	static initFx() {
		const bmp = new GfxFx(0, 0);
		Gfx.bmpFx = bmp;
		Gfx.makeTransp(bmp, Gfx.WHITE );
		Gfx.fx = new Store(bmp);

		Gfx.fx.addIndex("bad_star");
		Gfx.fx.slice(0, 0, 24, 24, 3);

		Gfx.fx.addIndex("burn");
		Gfx.fx.slice(48, 32, 16, 24, 8 );
		Gfx.fx.addAnim("burn", [0, 1, 2, 3, 4, 5, 6, 7], [1, 1, 1, 2, 2, 2, 3, 3]);

		Gfx.fx.addIndex("blood");
		Gfx.fx.slice(0, 48, 32, 32);

		Gfx.fx.addIndex("blood_trace");
		Gfx.fx.slice(32, 66, 16, 12, 8);
		Gfx.fx.addAnim("blood_trace", [0, 1, 2, 3, 4, 5, 6, 7], [3, 2, 1]);

		Gfx.fx.addIndex("blood_mini_spot");
		Gfx.fx.slice(0, 80, 16, 16);
		Gfx.fx.slice(16, 80, 8, 8, 2, 2);

		Gfx.fx.addIndex("slash");
		Gfx.fx.slice(32, 56, 32, 8);

		Gfx.fx.addIndex("bomb");
		Gfx.fx.slice(32, 80, 16, 16, 3);
		Gfx.fx.addAnim("bomb", [0, 1, 2], [4, 2, 4] );

		Gfx.fx.addIndex("miniflame");
		Gfx.fx.slice(64, 56, 8, 8, 9);
		Gfx.fx.addAnim("miniflame", [0, 1, 2, 3, 4, 5, 6, 7, 8], [1, 1, 1, 1, 2] );

		Gfx.fx.addIndex("record");
		Gfx.fx.slice(80,80,29,5,1,2);
		Gfx.fx.addAnim("record", [0, 1], [6] );

		Gfx.fx.addIndex("onde");
		Gfx.fx.slice(80,0,32,32,6);
		Gfx.fx.addAnim("onde", [0, 1, 2, 3, 4, 5]);
		Gfx.fx.addAnim("onde_slow", [0, 1, 2, 3, 4, 5],[2]);

		Gfx.fx.addIndex("blood_drop");
		Gfx.fx.slice(1, 62, 3, 3);

		Gfx.fx.addIndex("body_explode");
		Gfx.fx.slice(0, 96, 32, 32, 10);
		Gfx.fx.addAnim("body_explode", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 1, 1, 2, 3, 4, 3, 2, 1]);

		Gfx.fx.addIndex("smiley");
		Gfx.fx.slice(192, 32, 32, 32 );

		Gfx.fx.addIndex("pin");
		Gfx.fx.slice(112, 80, 16, 16 );
		Gfx.fx.slice(112, 80, 16, 16, 1, 1, true );

		Gfx.fx.addIndex("spark_onde");
		Gfx.fx.slice(128, 80, 8, 8, 2, 2);
		Gfx.fx.addAnim("spark_onde", [0, 1, 2, 3 ], [1, 2, 3, 4]);

		Gfx.fx.addIndex("volt");
		Gfx.fx.slice(144, 80, 8, 8, 2, 2);
		Gfx.fx.addAnim("volt", [0, 1, 2, 3 ], [2]);

		Gfx.fx.addIndex("soap");
		Gfx.fx.slice(160, 64, 16, 16, 8, 1);
		Gfx.fx.addAnim("soap",[0,1,2,3,4,5,6,7],[2]);

		Gfx.fx.addIndex("pink_ribbon");
		Gfx.fx.slice(224, 32, 32, 32 );

		Gfx.fx.addIndex("tennis_ball");
		Gfx.fx.slice(160, 80, 8, 8, 3 , 2 );
		Gfx.fx.addAnim("tennis_ball",[0,1,2,3,4,5],[2]);

		Gfx.fx.addIndex("big_shield");
		Gfx.fx.slice(256,32,32,32 );

		Gfx.fx.addIndex("crane");
		Gfx.fx.slice(0, 128, 16, 24, 12 );
		Gfx.fx.addAnim("crane", [0, 1, 2, 3, 3, 4, 4, 4, 5, 5, 6, 7, 8, 9, 10, 11]);

		Gfx.fx.addIndex("pulse");
		Gfx.fx.slice(192, 128, 32, 32, 3 );
		Gfx.fx.addAnim("pulse", [0, 1, 2], [1]);

		Gfx.fx.addIndex("line_fade");
		Gfx.fx.slice(144, 152, 8, 8, 5 );
		Gfx.fx.addAnim("line_fade", [0, 1, 2, 3, 4], [2]);

		Gfx.fx.addIndex("spark_dust");
		Gfx.fx.slice(184, 80, 8, 8, 4, 2);
		Gfx.fx.addAnim("spark_dust", [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 2, 3, 3], [1]);
		Gfx.fx.addAnim("spark_dust_fast", [0, 1, 0, 1, 0, 1, 2, 3, 3], [1]);
		Gfx.fx.addAnim("spark_dust_blow", [4, 5, 6, 0], [1]);
		Gfx.fx.addAnim("spark_dust_pulse", [0, 0, 0, 2], [2]);

		Gfx.fx.addIndex("grain");
		Gfx.fx.slice(216, 80, 8, 8, 5);

		Gfx.fx.addIndex("snake_parts");
		Gfx.fx.slice(216, 88, 8, 8, 6 );

		Gfx.fx.addIndex("bubble");
		Gfx.fx.slice(0, 152, 16, 16, 5 );
		Gfx.fx.addAnim("bubble", [0, 1, 2, 3, 4], [2,2,8,2,2]);

		Gfx.fx.addIndex("runes");
		Gfx.fx.slice(80, 152, 16, 16, 4 );

		Gfx.fx.addIndex("cross");
		Gfx.fx.slice(165, 69, 3, 3, 1 );

		Gfx.fx.addIndex("mini_star");
		Gfx.fx.slice(256, 80, 8, 8 );

		Gfx.fx.addIndex("soup");
		Gfx.fx.slice(144, 160, 32, 18, 5, 2 );
		Gfx.fx.addAnim("soup", [0, 1, 2, 3, 4, 5, 6, 7, 8], [2]);

		Gfx.fx.addIndex("wisp");
		Gfx.fx.slice(0, 184, 24, 40, 4 );
		Gfx.fx.addAnim("wisp", [0, 1, 2, 3], [4]);

		Gfx.fx.addIndex("ghost");
		Gfx.fx.slice(0, 168, 16, 16, 9 );
		Gfx.fx.slice(16, 168, 16, 16, 7, 1, true );
		Gfx.fx.addAnim("ghost", [4, 3, 2, 1, 0, 9, 10, 11 , 12 , 13 , 14, 15, 8, 7, 6, 5] , [1]);
	}
	static initMain() {
		const bmp = new GfxMain(0,0);
		Gfx.makeTransp(bmp, Gfx.WHITE );
		Gfx.main = GfxCard.sheet = new Store(bmp);
		Gfx.main.addIndex("cards");
		Gfx.main.slice(0, 0, 43, 62, 2);

		Gfx.main.addIndex("frutibar");
		Gfx.main.slice(0, 64, 12, 9, 2 );
		Gfx.main.addIndex("frutibar_bg");
		Gfx.main.slice(24, 64, 12, 8 );

		Gfx.main.addIndex("key");
		Gfx.main.slice(0, 80, 16 , 16);

		Gfx.main.addIndex("round_key");
		Gfx.main.slice(48, 80, 16 , 16);

		Gfx.main.addIndex("card_dark");
		Gfx.main.slice(86, 0, 43, 62);

		Gfx.main.addIndex("prime");
		Gfx.main.slice(129, 0, 43, 62);

		Gfx.main.addIndex("shield");
		Gfx.main.slice(88, 64, 6, 8, 10);

		Gfx.main.addIndex("checkbox");
		Gfx.main.slice(48, 80, 8, 8, 2);

		Gfx.main.addIndex("mojo");
		Gfx.main.slice(172, 0, 76, 62, 2);

		Gfx.main.addIndex("loading_bar");
		Gfx.main.slice(64, 80, 60, 5, 1, 5);
		Gfx.main.addAnim("loading_bar", [0, 1, 2, 3, 4], [2]);

		Gfx.main.addIndex("icon_play");
		Gfx.main.slice(88, 72, 8, 8, 2);

		Gfx.main.addIndex("icon_skull");
		Gfx.main.slice(112, 72, 8, 8 );

		Gfx.main.addIndex("icon_star");
		Gfx.main.slice(120, 72, 8, 8 );

		Gfx.main.addIndex("icon_flash");
		Gfx.main.slice(128, 72, 8, 8 );

		Gfx.main.addIndex("icon_freq");
		Gfx.main.slice(136, 72, 3, 3, 3 );

		Gfx.main.addIndex("art_control");
		Gfx.main.slice(0, 128, 96, 64, 3 );
		Gfx.main.slice(0, 128, 192, 64 );

		Gfx.main.addIndex("mouse_icon");
		Gfx.main.slice(160, 64, 16, 16, 3 );
		Gfx.main.addAnim("mouse_icon", [0, 1, 2, 1], [2]);

		Gfx.main.addIndex("icon_token");
		Gfx.main.slice(16, 96, 9, 9 );

		Gfx.main.addIndex("icon_draft");
		Gfx.main.slice(25, 96, 9, 9, 3 );

		Gfx.main.addIndex("medium_card");
		Gfx.main.slice(208, 64, 22, 32 );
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
		bmp.threshold(bmp, bmp.rect, new Point(0, 0), "==", int(color), 0x00FFFFFF );
	}
	static paintBlood(color) {
		const bmp = Gfx.bmpFx;
		if( !bmp.blood ) {
			bmp.blood = [];
			for (let y = 0; y < bmp.height; y++) for (let x = 0; x < bmp.width; x++) if( bmp.getPixel32(x, y) == 0xFFC50202 ) bmp.blood.push([x, y]);
		}
		for (const [x, y] of bmp.blood) bmp.setPixel32(x, y, color);
	}
}
