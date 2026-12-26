import { BlendMode, GlowFilter, Lib, MovieClip, Sprite } from '../flash/index.js';
import { Lang } from '../common/Lang.js';
import { Gfx } from './Gfx.js';
import { CardType } from '../common/CardType.js';
import { Obj, Phoneme, fields, int, random } from '../common/compat.js';
import { Element, Screen } from '../pix/index.js';
import { GfxCard } from '../common/GfxCard.js';
import { Snk } from '../common/Snk.js';

export class Main extends Obj{
	static root = null;
	static XMAX = 4;
	static YMAX = 2;
	static MARGIN = 2;
	static domain = null;

	static main(p) {
		Main.root = new MovieClip();

		Lang.init();
		Gfx.init();

		Main.domain = p.dom ;

		let data;
		if( Main.domain != null ) {
			data = p.data;
		}else {
			data = { _list:[] };
			for (let i = 0; i < 8; i++) {
				const o = { _id:CardType.ARROSOIR,_desc:"bonjour",_success:random(2)==0,_visible:random(4)>0};
				data._list.push(o);
			}
		}

		const ma = Main.MARGIN;
		const ww = Vig.WIDTH + ma;
		const hh = Vig.HEIGHT + ma;
		const width = ma+ww*Main.XMAX * 2;
		const height = ma + hh * Main.YMAX * 2;
		Main.root.graphics.beginFill(0xFFFFFF);
		Main.root.graphics.drawRect(0, 0, width, height);

		for (let y = 0, yMax = Main.YMAX; y < yMax; y++) {
			for (let x = 0, xMax = Main.XMAX; x < xMax; x++) {
				const vig = new Vig(data._list.shift());
				vig.x = Main.MARGIN + x * ww;
				vig.y = Main.MARGIN + y * hh;
				Main.root.addChild(vig);
			}
		}

		const screen = new Screen(Main.root,width, height, 2);
		Lib.current.addChild(screen);

		screen.update();
	}
}

export class Vig extends Sprite {
	static {
		fields(this, {
			data: null,
		});
	}

	static WIDTH = 102;
	static HEIGHT = 94;

	construct(d) {
		super.construct();
		this.data = d;

		const bg = new Element();
		const bgId = ( this.data._visible )?0:1;
		bg.drawFrame(Gfx.bg.get(bgId),0,0 );
		this.addChild(bg);

		if( bgId == 0 ) this.displayInfos();
	}
	displayInfos() {
		const card = new GfxCard();
		card.setType( this.data._id);
		card.x = Vig.WIDTH * 0.5;
		card.y = Vig.HEIGHT * 0.5 - 11;
		card.coef = 0.25;
		card.majSprite();
		this.addChild(card);
		if( this.data._success ) {
			card.blendMode = BlendMode.LAYER;
			card.alpha = 0.25;
		}

		const txt = Phoneme.removeAccentsUTF8( this.data._desc ).toUpperCase();

		let f = Snk.getField(0xFFFFFF, 8, -1);
		f.multiline = true;
		f.wordWrap = true;
		f.width = Vig.WIDTH;
		f.text = txt;
		f.height = f.textHeight + 4;
		f.x = int((Vig.WIDTH-(f.textWidth+3)) * 0.5);
		f.y = Vig.HEIGHT - int(12+f.textHeight*0.5);
		this.addChild(f);

		if( !this.data._success ) return;

		f.alpha = 0.5;

		f = Snk.getField(0xFF4444, 8, -1, "nokia");
		f.text = Lang.SUCCESS;
		this.addChild(f);
		f.x = card.x - (f.textWidth+3)*0.5;
		f.y = card.y-8;
		f.filters = [new GlowFilter(0xFFFFFF,1,2,2,100)];
	}
}
