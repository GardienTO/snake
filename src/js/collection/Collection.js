import { DepthManager } from '../mt/DepthManager.js';
import { Gfx } from './Gfx.js';
import { bind, fields, int } from '../common/compat.js';
import { Manager } from '../mt/fx/Manager.js';
import { BlendMode, Event, GlowFilter, MouseEvent, MovieClip, Sprite } from '../flash/index.js';
import { Tween } from '../mt/fx/Tween.js';
import { Main } from './Main.js';
import { CardDisplay } from './mod/CardDisplay.js';
import { Market } from './mod/Market.js';
import { Lottery } from './mod/Lottery.js';
import { Bazar } from './mod/Bazar.js';
import { Element, PixSprite } from '../pix/index.js';
import { Lang } from '../common/Lang.js';
import { Filt } from '../mt/Lib.js';
import { MtFlash } from '../mt/fx/Flash.js';

export class Collection extends Sprite{
	static {
		fields(this, {
			dm: null,
			buts: null,
			motion: false,
			fxm: null,
			action: null,
			module: null,
			step: 0,
		});
	}

	static WIDTH = 400;
	static HEIGHT = 208;
	static MOTION_SPEED = 0.05;

	static me = null;

	construct() {
		super.construct();
		Collection.me = this;
		this.dm = new DepthManager(this);

		this.motion = false;

		this.graphics.beginFill(Gfx.col("green_0"));
		this.graphics.drawRect(0, 0, Collection.WIDTH, Collection.HEIGHT);

		this.buts = [];
		for (let id = 0; id < 4; id++) {
			const but = new ButSec(id);
			but.y = id * ButSec.SIDE;
			this.dm.add(but, 1);
			but.action = this.openSection.bind(this, id);
			this.buts.push(but);
		}

		this.fxm = new Manager();
		this.addEventListener(Event.ENTER_FRAME,bind(this, this.update));

		this.buts[0].select(null);
	}

	openSection(id) {
		let sens = 1;

		if( this.module != null ) {
			sens = (this.module.mid < id)?-1:1;
			const fx = new Tween(this.module, this.module.x, Collection.HEIGHT * sens, Collection.MOTION_SPEED);
			fx.onFinish = bind(this.module, this.module.kill);
			fx.curveInOut();
		}

		switch(id) {
			case 0: this.module = new CardDisplay(Main.data._cards); break;
			case 1: this.module = new Market(); break;
			case 2: this.module = new Lottery(); break;
			case 3: this.module = new Bazar(); break;
		}

		this.module.mid = id;
		this.module.y = -Collection.HEIGHT*sens;
		const fx = new Tween(this.module, this.module.x, 0, Collection.MOTION_SPEED);
		fx.curveInOut();
		fx.onFinish = () => { Collection.me.motion = false; Collection.me.module.init(); };

		this.motion = true;
	}

	update(e) {
		this.fxm.update();
		const a = PixSprite.all.slice();
		for (const sp of a) sp.update();

		this.module.update();
	}
}

class ButSec extends MovieClip {
	static {
		fields(this, {
			id: 0,
			bg: null,
			icon: null,
			title: null,
			action: null,
		});
	}
	static SIDE = 52;

	construct(id) {
		this.id = id;
		super.construct();
		this.blendMode = BlendMode.LAYER;

		this.bg = new Element();
		this.bg.drawFrame(Gfx.collection.get("section_bg_small"),0,0);
		this.icon = new Element();
		this.icon.drawFrame(Gfx.collection.get(id, "section_icons"));
		this.icon.x = ButSec.SIDE * 0.5;
		this.icon.y = ButSec.SIDE * 0.5 + 3;

		this.title = Main.getField(0xFFFFFF, 8, -1, "nokia");
		this.title.text = Lang.COLLECTION_SECTIONS[id];
		this.title.width = this.title.textWidth + 3;
		this.title.x = int((ButSec.SIDE - this.title.width) * 0.5);
		this.title.y = -1;
		this.title.filters = [ new GlowFilter(Gfx.col("green_2"), 1, 4, 4, 40) ];

		this.addChild(this.bg);
		this.addChild(this.icon);
		this.addChild(this.title);

		this.addEventListener( MouseEvent.CLICK, bind(this, this.select) );
	}

	select(e) {
		if( !this.mouseEnabled || Collection.me.motion ) return;
		this.light();
		this.action();
	}

	light() {
		for (const b of Collection.me.buts) if( b != this ) b.unlight();
		this.title.textColor = 0xFFFFFF;
		Filt.glow(this.icon, 4, 400, 0xFFFFFF);
		new MtFlash(this.icon,0.07);
		new MtFlash(this.bg,0.15);
		this.mouseEnabled = false;
	}
	unlight() {
		this.title.textColor = Gfx.col("green_0");
		this.icon.filters = [];
		this.mouseEnabled = true;
	}
}
