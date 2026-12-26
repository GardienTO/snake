import { BitmapData, GlowFilter, Sprite } from '../flash/index.js';
import { CardType } from './CardType.js';
import { DecodeBitmap, fields, int } from './compat.js';
import { Element, Store } from '../pix/index.js';
import { Snk } from './Snk.js';
import { Col } from '../mt/Lib.js';
import { Data } from './Data.js';

class GfxArts extends BitmapData {
	static IMAGE = 'arts';
}

export class GfxCard extends Sprite {
	static sheet = null;

	static {
		fields(this, {
			type: null,
			data: null,
			coef: NaN,
			glowScale: NaN,
			illus: null,
			iconFlash: null,
			iconFreq: null,
			title: null,
			mojo: null,
			face: null,
			back: null,
			box: null,
			fieldCopies: null,
		});
	}

	static WIDTH = 43;
	static HEIGHT = 62;

	construct(gs = 1.0) {
		GfxCard.initStore();
		super.construct();
		this.coef = 0;
		this.glowScale = gs;
		this.genSprite();
		this.setType(CardType.ARROSOIR);
	}

	genSprite() {
		const mx = int(GfxCard.WIDTH * 0.5 );
		const my = int(GfxCard.HEIGHT * 0.5 );

		const textFilter = new GlowFilter(0x553300, 1, 2*this.glowScale, 2*this.glowScale, 30);
		const textColor = 0xEEDD88;

		this.face = new Sprite();
		this.illus = new Element();
		this.illus.setAlign(0, 0);
		this.illus.x = int( (GfxCard.WIDTH - this.illus.width) * 0.5 - mx);
		this.illus.y = (GfxCard.HEIGHT - this.illus.height) * 0.5 - my - 1;
		this.illus.pxx();

		this.iconFlash = new Element();
		this.iconFlash.drawFrame( GfxCard.sheet.get("icon_flash") );
		this.iconFlash.x = -13;
		this.iconFlash.y = GfxCard.HEIGHT * 0.5 - 6;

		this.iconFreq = new Element();
		this.iconFreq.x = 13;
		this.iconFreq.y = GfxCard.HEIGHT * 0.5 - 7;

		const f = Snk.getField(textColor, 8,-1);
		f.width = 12;
		f.x = 3-int(f.width*0.5);
		f.y = GfxCard.HEIGHT*0.5 - 12;
		f.filters = [textFilter];
		this.mojo = f;

		this.title = Snk.getField(textColor, 8,0);
		this.title.y = - GfxCard.HEIGHT * 0.5;
		this.title.filters = [textFilter];

		let cover = new Element();
		cover.drawFrame( GfxCard.sheet.get(1, "cards"));
		this.face.addChild(this.illus);
		this.face.addChild(cover);
		this.face.addChild(f);
		this.face.addChild(this.title);
		this.face.addChild(this.iconFlash);
		this.face.addChild(this.iconFreq);

		this.back = new Sprite();
		cover = new Element();
		cover.drawFrame( GfxCard.sheet.get(0, "cards"));
		this.back.addChild(cover);

		this.box = new Sprite();
		this.addChild(this.box);
		this.box.addChild(this.face);
		this.box.addChild(this.back);
	}
	majSprite() {
		this.face.scaleX = Snk.sin(this.coef * 6.28);
		this.back.scaleX = -this.face.scaleX;
		this.face.visible = this.face.scaleX > 0;
		this.back.visible = this.back.scaleX > 0;

		const bright = 120;
		const n = int(Snk.cos(this.coef * 6.28 ) * bright);
		Col.setColor( this.face, 0, -n );
		Col.setColor( this.back, 0, n );
	}

	setType(t) {
		this.type = t;

		const n = this.type;
		this.data = Data.CARDS[n];

		this.illus.drawFrame(GfxCard.art.get(n), 0.5, 0.5);
		this.title.text = Data.TEXT[n].name;
		this.title.width = Math.min(GfxCard.WIDTH,this.title.textWidth + 3);
		this.title.x = -int(this.title.width * 0.5);

		this.mojo.text = String(this.data.mojo);

		this.iconFlash.visible = this.data.multi != null;
		this.iconFreq.drawFrame( GfxCard.sheet.get(this.getFreq(this.data.freq),"icon_freq") );
	}
	getFreq(str) {
		if( str == "C" ) return 0;
		if( str == "U" ) return 1;
		if( str == "R" ) return 2;
		return -1;
	}

	kill() {
		this.parent.removeChild(this);
	}
	displayCopies(n) {
		if( this.fieldCopies == null ) {
			this.fieldCopies = Snk.getField(0xFFFFFF, 8, -1, "nokia");
			this.face.addChild(this.fieldCopies);
			this.fieldCopies.filters = [ new GlowFilter(0, 1, 2*this.glowScale, 2*this.glowScale, 20)];
			this.fieldCopies.x = 7;
			this.fieldCopies.y = 10;
			this.fieldCopies.width = 20;
		}
		this.fieldCopies.text = "x" + String(n);
		this.fieldCopies.x = 10 - int(this.fieldCopies.textWidth * 0.5);
		this.fieldCopies.visible = n > 1;
	}

	static art = null;
	static initStore() {
		if( GfxCard.art != null) return;
		const bmp = new GfxArts(0, 0);
		DecodeBitmap.run(bmp);
		GfxCard.art = new Store(bmp);
		GfxCard.art.addIndex("main");

		const ww = 10;
		const hh = Math.ceil(Data.getCardMax() / ww);
		GfxCard.art.slice(0, 0, 37, 43, ww, hh);
	}
}
