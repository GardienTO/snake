import { DFruit } from '../common/DFruit.js';
import { Main } from './Main.js';
import { DepthManager } from '../mt/DepthManager.js';
import { PixSprite } from '../pix/index.js';
import { Gfx } from './Gfx.js';
import { fields, int } from '../common/compat.js';
import { Sprite, TextField, TextFormatAlign } from '../flash/index.js';
import { Lang } from '../common/Lang.js';
import { Data } from '../common/Data.js';
import { Col } from '../mt/Lib.js';

export class Vig extends Sprite{
	static {
		fields(this, {
			data: null,
			dm: null,
		});
	}

	static WIDTH = 219;
	static HEIGHT = 48;

	construct(id, num) {
		super.construct();

		this.data = DFruit.LIST[id];

		Main.root.addChild(this);
		this.dm = new DepthManager(this);

		const bg = new PixSprite();
		bg.drawFrame(Gfx.bg.get(0),0,0);
		this.dm.add(bg,0);

		let lvl = 0;
		const a = DFruit.EXPLIMIT;
		const n = num;
		let coef = 1.0;
		for (const lim of a) if( n >= lim) lvl++;
		coef = n / a[a.length - 1];

		const f = this.getField(3, 0, 8, "nokia");
		const ww = 28;
		f.x = Vig.WIDTH - (ww-2);
		f.width = ww;
		f.y = 6;
		f.text = String(num);

		const hh = int(Math.min(coef,1)*27);
		const bar = new Sprite();
		this.dm.add(bar, 1);
		bar.graphics.beginFill(0xfe4b4b);
		bar.graphics.drawRect(0, 0, 7, hh);
		bar.x = Vig.WIDTH-11;
		bar.y = 47 - hh;

		this.displayData(lvl, this.data, id, coef);
	}

	displayData(lvl, data, id, coef) {
		let f = this.getField((lvl>1)?0:4, -1, 8, "nokia");
		f.x = 0;
		f.y = -2;

		f.text = Lang.FRUIT_UNKNOWN;
		if( lvl > 1 ) {
			f.text = Data.TEXT[id].fruit ;
			f.width = Math.min( 180, f.textWidth + 4 );
		}

		f = this.getField(2, 1, 8 );
		f.x = 144;
		f.y = 8;
		f.width = 50;
		f.text = "no."+String(data.rank+1);

		const fruit = new PixSprite();
		fruit.drawFrame(Gfx.fruits.get(id));
		fruit.x = 19;
		fruit.y = 19 + 10;
		this.dm.add(fruit, 1);
		if( lvl == 0 ) Col.setPercentColor( fruit, 1, 0x52B31E);
		else {
			const shade = new PixSprite();
			shade.drawFrame(Gfx.fruits.get(id));
			shade.x = fruit.x + 2;
			shade.y = fruit.y + 2;
			this.dm.add(shade, 0);
			Col.setPercentColor( shade, 1, 0x52B31E);
		}

		if( lvl >= 3 ){
			const a = Lang.FRUIT_PROPS;
			const b = [int(DFruit.getFruitAverageScore(data.rank) * data.score * 0.1), data.vit + " " + Lang.WEIGHT_UNIT, data.cal + " "+Lang.CAL_UNIT, data.sta + " "+Lang.TIME_UNIT];
			for (let i = 0; i < 4; i++) {
				const f = this.getField(1,-1);
				f.x = 38;
				f.y = 9+i*7;
				f.text = a[i] + " :";
				f.width = f.textWidth + 4;
				const ff = this.getField(0,-1);
				ff.x = 108;
				ff.y = f.y;
				ff.text = String(b[i]);
			}
		}

		f = this.getField(2, -1,8);
		f.x = 38;
		f.y = 38;
		f.width = 200;
		if( lvl >= 4 ) {
			let str = "";
			for (const n of data.tags) {
				if( str.length > 0 ) str += ",";
				str += Lang.FRUIT_TAGS[n];
			}
			f.text = str;
		}
	}

	getField(col = 0, align = 0, size = 8, font = "04b03") {
		const field = new TextField();
		field.selectable = false;
		field.embedFonts = true;
		const tf = field.getTextFormat();
		tf.color = [0xFFFFFF,0xc7ff77,0x319202,0xFFDDDD,0x52b31e][col];
		tf.font = font;
		tf.size = size;
		tf.align = [TextFormatAlign.LEFT, TextFormatAlign.CENTER, TextFormatAlign.RIGHT][align + 1];
		field.defaultTextFormat = tf;
		this.dm.add(field, 1);
		return field;
	}

	kill() {
		Main.root.removeChild(this);
	}
}
