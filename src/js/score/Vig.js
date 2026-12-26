import { Main } from './Main.js';
import { DepthManager } from '../mt/DepthManager.js';
import { Element, PixSprite } from '../pix/index.js';
import { Gfx } from './Gfx.js';
import { bind, fields, int } from '../common/compat.js';
import { Inter } from './Inter.js';
import { ScoreSection } from '../common/Protocol.js';
import { Blink } from '../mt/fx/Blink.js';
import { Bitmap, BitmapData, Event, IOErrorEvent, Lib, Loader, LoaderContext, Matrix, Sprite, TextField, TextFormatAlign, URLRequest } from '../flash/index.js';
import { ButPix } from './ButPix.js';

export class Vig extends Sprite {
	static {
		fields(this, {
			replayId: 0,
			dm: null,
			score: null,
			vx: 0,
			loaded: 0,
			fdl: null,
		});
	}
	static WIDTH = 280;
	static HEIGHT = 22;

	construct(data, sid, pos ) {
		this.score = data._score[sid];
		this.replayId = this.score._replayId;
		super.construct();

		Main.root.addChild(this);
		this.dm = new DepthManager(this);

		const bg = new PixSprite();
		bg.drawFrame(Gfx.bg.get(0),0,0);
		this.dm.add(bg, 0);

		const num = this.getField(1,-1, 8,"nokia");
		num.x = 0;
		num.y = 5;
		num.text = String(pos + 1);
		num.width = num.textWidth + 3;
		num.x = 9 - int(num.width * 0.5);

		let f = this.getField(1,-1);
		f.x = 40;
		f.y = 0;
		f.text = data._name;
		f.width = 100;
		if( data._name == Inter.me.data._me && Inter.me.activeSection.i != ScoreSection.SS_ARCHIVE.i ) new Blink(f,-1,12,4);

		f = this.getField(0,-1,8,"nokia");
		f.x = 40;
		f.y = 9;
		f.text = String(this.score._score);
		f.width = 100;

		if( data._avatar != null ) this.load(data._avatar);

		const ww = 20;
		const hh = 22;
		this.vx = Vig.WIDTH - (ww + 2) * 7;
		let x = this.vx;
		for (let i = 0; i < 6; i++) {
			if( i < this.score._cards.length ){
				const type = this.score._cards[i];
				const sp = new PixSprite();
				sp.drawFrame(Gfx.arts.get(type), 0, 0);

				const bmp = new Bitmap( new BitmapData(ww, hh, false, 0xFF0000) );
				this.dm.add(bmp, 1);
				bmp.x = x;
				const m = new Matrix();
				m.translate( -9, -10);
				bmp.bitmapData.draw(sp, m);
				Gfx.bg.get(3).drawAt(bmp.bitmapData, 0, 0);
			}else {
				const p = new Element();
				p.drawFrame( Gfx.bg.get(4), 0, 0);
				this.dm.add(p, 1);
				p.x = x;
			}

			x += (ww+2);
		}

		const a = [];
		for (let i = 0; i < 2; i++) a.push( Gfx.bg.get(i,"but_replay") );
		const b = new ButPix(bind(this, this.replay), a);
		b.x = Vig.WIDTH - 11;
		b.y = 11;
		this.dm.add(b, 1);
		Main.buts.push(b);
	}
	replay() {
		const url = new URLRequest( Main.domain + "/game/replay?id=" + this.replayId );
		Lib.getURL(url,"_self");
	}
	load( url ) {
		const loadContext = new LoaderContext();
		loadContext.checkPolicyFile = true ;

		this.loaded = 0;
		this.fdl = new Loader();
		this.fdl.contentLoaderInfo.addEventListener( Event.COMPLETE, bind(this, this.onLoaded) );
		this.fdl.contentLoaderInfo.addEventListener( Event.INIT, bind(this, this.onLoaded) );
		this.fdl.contentLoaderInfo.addEventListener( IOErrorEvent.IO_ERROR, bind(this, this.error));
		this.fdl.load( new URLRequest(url), loadContext );
		this.fdl.x = 19;
		this.fdl.y = 1;

		const mask = new PixSprite();
		mask.drawFrame(Gfx.bg.get(1),0,0);
		mask.x = this.fdl.x;
		mask.y = this.fdl.y;
		this.dm.add(mask,2);
	}
	error(e) {
	}
	onLoaded(e) {
		this.loaded++;
		if( this.loaded == 2 ) {
			this.dm.add(this.fdl, 1);
			this.fdl.width = 20;
			this.fdl.height = 20;
			Main.screen.update();
		}
	}

	getField(col = 0, align = 0, size = 8, font = "04b03") {
		const field = new TextField();
		field.selectable = false;
		field.embedFonts = true;
		const tf = field.getTextFormat();
		tf.color = [0xFFFFFF,0xc7ff77,0x319202,0xFFDDDD][col];
		tf.font = font;
		tf.size = size;
		tf.align = [TextFormatAlign.LEFT, TextFormatAlign.CENTER, TextFormatAlign.RIGHT][align + 1];
		field.defaultTextFormat = tf;
		this.dm.add(field, 1);
		return field;
	}

	kill() {
		if( this.parent != null) this.parent.removeChild(this);
	}
}
