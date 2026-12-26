import { BlendMode, DropShadowFilter, Event, Lib, MouseEvent, SharedObject, Sprite, URLRequest } from '../flash/index.js';
import { DepthManager } from '../mt/DepthManager.js';
import { Manager } from '../mt/fx/Manager.js';
import { Data } from '../common/Data.js';
import { MojoBox } from './browser/MojoBox.js';
import { Cs } from './Cs.js';
import { Element, PixSprite, Screen } from '../pix/index.js';
import { Main } from './Main.js';
import { Obj, bind, fields, int, remove } from '../common/compat.js';
import { Nav } from './browser/Nav.js';
import { Gfx } from './Gfx.js';
import { Lang } from '../common/Lang.js';
import { Card } from './Card.js';
import { Col, Filt, Num } from '../mt/Lib.js';
import { CardType } from '../common/CardType.js';
import { Codec } from '../common/Codec.js';
import { Blink } from '../mt/fx/Blink.js';
import { Snk } from '../common/Snk.js';
import { But } from './But.js';

export class Browser extends Obj {
	static {
		fields(this, {
			params: null,
			hand: null,
			handCards: null,
			data: null,
			screen: null,
			nav: null,
			fieldMojo: null,
			mojoTotal: 0,
			mojoMin: 0,
			mojoMax: 0,
			mojoBox: null,
			action: null,
			bg: null,
			bgf: null,
			bgf2: null,
			root: null,
			dm: null,
			fxm: null,
			fieldTuto: null,
			selection: null,
			coef: NaN,
			mcHint: null,
			gt: 0,
			scrollMod: 0,
			scroll: null,
			buts: null,
			centralField: null,
			favorites: null,
		});
	}

	static DP_BG = 0;
	static DP_FG = 1;
	static DP_BG_INTER = 2;
	static DP_CARDS = 3;
	static DP_INTER = 4;

	static TOP_BAR = 0;
	static DESC_BAR = 11;
	static TUTO_PLAY = 16;
	static me = null;

	construct(data) {
		Browser.me = this;
		this.root = new Sprite();
		this.dm = new DepthManager(this.root);
		this.fxm = new Manager();

		this.mojoTotal = 0;
		this.mojoMin = Data.MOJO_PLAY;
		this.mojoMax = Data.MOJO_PLAY;
		this.hand = [];
		this.handCards = [];

		this.data = data;
		this.initBg();

		this.mojoBox = new MojoBox();
		this.buts = [];

		const so = SharedObject.getLocal("snake");
		if( so.data.controlType == null ) {
			so.data.controlType = 0;
			so.data.gore = data._age == null || data._age >= 12;
		}

		const sc = 2;
		this.screen = new Screen(this.root, Cs.mcw*sc, Cs.mch*sc, sc) ;
		Main.dm.add(this.screen, 1);
		Lib.current.stage.addEventListener( MouseEvent.CLICK, bind(this, this.click) );
		Lib.current.addEventListener(Event.ENTER_FRAME, bind(this, this.update));
	}

	initNav() {
		this.nav = new Nav();
		this.nav.root.y = Browser.TOP_BAR;
		this.nav.set( this.data._cards );
	}
	initBg() {
		this.bg = new Element();
		this.bg.drawFrame( Gfx.browser.get(0),0,0 );
		this.dm.add(this.bg, Browser.DP_BG);

		this.bgf = new Element();
		this.bgf.drawFrame( Gfx.browserFront.get(0),0,0 );
		this.dm.add(this.bgf, Browser.DP_INTER);

		this.bgf2 = new Element();
		this.bgf2.drawFrame( Gfx.browserFront.get(1), 0, 0 );
		this.bgf2.y = Nav.HEIGHT;
		this.dm.add(this.bgf2, Browser.DP_FG);
	}
	majInter() {
		this.majTuto();
		this.mojoBox.setValue( this.mojoMax - this.mojoTotal );
		this.favorites?.maj();
	}
	majTuto() {
		if( this.data._plays >= Browser.TUTO_PLAY ) return;

		if( this.fieldTuto == null ) {
			this.fieldTuto = Cs.getField(0xFFFFFF, 8, -1, "nokia");
			this.dm.add(this.fieldTuto, Browser.DP_INTER);
			this.fieldTuto.y = this.mojoBox.y + 65;
			this.fieldTuto.visible = false;
		}
		let str = "";
		let sum = 0;
		for (const hc of this.hand) {
			if(hc.leave) continue;
			let n = hc.card.data.mojo;
			sum += n;
			if( str.length > 0 && n >= 0 ) str += "+";
			if( str.length > 0 && n < 0 ) {
				str += "-";
				n = int(Math.abs(n));
			}
			str += n;
		}
		if(str.length == 0) str = "0";
		const max = Cs.MAX_MOJO;

		if( sum < max ) str = Lang.CARD_LEFT+str+" < " + max;
		else if( sum > max ) str = Lang.CARD_FULL+str+" > " + max;
		else str = Lang.START_GAME;

		this.fieldTuto.text = str;
		this.fieldTuto.width = this.fieldTuto.textWidth + 3;
		this.fieldTuto.x = int((Cs.mcw - this.fieldTuto.width) * 0.5);
	}

	update(e) {
		if(this.action != null) this.action();

		const a = PixSprite.all.slice();
		for (const sp of a) sp.update();

		for (const b of this.buts) b.checkOut();
		for (const b of this.buts) b.checkIn();

		this.fxm.update();
		this.updateScroller();
		this.screen.update();
	}
	updateSelection() {
		this.favorites?.checkOut();
		this.nav.update();
		this.updateHand();
		this.favorites?.checkIn();
	}

	updateHand() {
		const xm = this.root.mouseX * 0.5;
		const ym = this.root.mouseY * 0.5;

		let sel = null;
		for (const hc of this.hand) {
			hc.update();
			if( hc.tween == null && Math.abs( hc.x - xm) < Card.WIDTH*0.5 && Math.abs( hc.y - ym) < Card.HEIGHT*0.5 ) sel = hc;
		}
		if( sel != this.selection ) {
			this.unselect();
			if( sel != null ) this.select(sel);
		}

		this.mojoBox.update();
	}
	select(hc) {
		this.selection = hc;
		this.selection.card.fxOver();
		this.displayHint(this.selection.card.getDesc());
	}
	unselect() {
		if( this.selection == null ) return;
		this.selection.card.fxOut();
		this.selection = null;
		this.removeHint();
	}

	click(e) {
		if( this.nav!=null && this.nav.active ) {
			this.nav.click();
			return;
		}

		if( this.selection != null ) this.removeCard(this.selection);

		if(this.mojoBox.isAction() ) this.initFade();
		else this.favorites?.click();
	}

	addCard(hc) {
		for (const hc of Browser.me.hand) if( !hc.leave ) hc.moveToHand();
		this.testHandMax();
		this.mojoBox.majPos();
		this.incMojoTotal( hc.card.mojo);
		this.nav?.maj();
	}
	removeCard(hc) {
		const pos = this.nav.getSlotPos(hc.data);
		const lim = 60;
		pos.x = Num.mm( -lim, pos.x, Cs.mcw + lim);
		hc.moveTo( pos.x, pos.y );
		hc.onDest = bind(hc, hc.insertInPool);
		hc.leave = true;
		this.dm.over(hc);
		let id = 0;
		for (const hc of this.hand) {
			if( !hc.leave ){
				hc.id = id;
				hc.moveToHand();
				id++;
			}
		}
		this.mojoBox.majPos();

		this.incMojoTotal( -hc.card.mojo);
		this.nav?.maj();
	}
	// La carte Essai se joue seule
	isTraining() {
		return this.getStaticHand().some(hc => hc.card.type == CardType.TRAINING);
	}

	getHandY() {
		return Browser.TOP_BAR + Nav.HEIGHT + Browser.DESC_BAR + 26;
	}
	getHandTotal() {
		let max = 0;
		for (const hc of this.hand) if(!hc.leave) max++;
		return max;
	}
	getStaticHand() {
		const h = [];
		for (const hc of this.hand) if(!hc.leave) h.push(hc);
		return h;
	}
	incMojoTotal(inc) {
		this.mojoTotal += inc;
		this.mojoBox.setReady( this.mojoTotal >= this.mojoMin && this.mojoTotal <= this.mojoMax );
		this.majInter();
	}
	getHandMax() {
		let max = Cs.MAX_HAND;
		const a = [];
		for (const hc of this.getStaticHand()) a.push( hc.card.type);
		for (const type of a) {
			if( type == CardType.PICK_AXE ) max = 3;
			if( type == CardType.BOUNTY ) max = 3;
			if ( type == CardType.TRAINING ) return 1;
		}
		return max;
	}
	testHandMax() {
		while( this.getHandMax() < this.getStaticHand().length ) {
			this.removeCard(this.getStaticHand()[0]);
		}
	}
	initFade() {
		this.action = bind(this, this.updateFade);
		Lib.current.stage.removeEventListener( MouseEvent.CLICK, bind(this, this.click) );
		this.coef = 0;

		if( this.fieldTuto != null ) this.fieldTuto.alpha = 0;
		if( this.favorites != null ) this.favorites.visible = false;

		for (const hc of this.hand) hc.moveToGamePos();
	}
	updateFade() {
		this.coef = Math.min(this.coef + 0.05, 1);
		for (const hc of this.hand) hc.update();

		this.nav.root.y -= int(this.coef * 32);
		this.mojoBox.alpha = 1-this.coef*2;

		Col.setPercentColor(this.bg, this.coef, Gfx.col("green_1"));

		const late = Num.mm(0, this.coef * 2 - 1, 1);
		this.bgf.y -= late* 20;
		this.bgf2.y += late* 20;

		if(this.coef == 1) {
			this.initLoading();
		}
	}

	initLoading() {
		this.action = null;
		const box = Cs.getLoadingBox();

		this.dm.add(box.base, Browser.DP_BG_INTER);

		const cards = [];
		for (const hc of this.hand) cards.push(hc.card.type);
		const data = { _cards:cards, _v:Data.GAME_VERSION };

			Codec.load(Main.domain + "/start", data, bind(this, this.launch)) ;
	}
	launch(data) {
		switch( data._id ) {
			case null: this.displayError( "invalid GStartSend" ); break;
			case -1: this.displayError( "no selected cards" ); break;
			case -2: this.displayError( "invalid actions points check" ); break;
			case -3: this.displayError( "selected cards cant be used" ); break;
			case -4: this.displayError("it's too late for play in tournament") ; break;
		}
		if( data._id == null || data._id < 0 ) return;

		this.kill();
		Main.launchGame(data._id, data._cards, data._gid, null, false, data._v ) ;
	}
	displayError(str) {
		console.error(str);
	}
	displayHint(str,alpha = 1.0,warning = false) {
		if( this.mcHint != null ) this.removeHint();
		this.mcHint = new Sprite();
		this.dm.add(this.mcHint, Browser.DP_BG_INTER);

		const y = Browser.TOP_BAR + Nav.HEIGHT;

		const color = warning?0xFF0000:0xFFFFFF;
		const tf = Cs.getField(color, 8, -1, "nokia");
		tf.multiline = tf.wordWrap = true;
		this.mcHint.addChild(tf);
		tf.width = Cs.mcw;
		tf.htmlText = str;
		tf.width = tf.textWidth + 6;
		tf.height = tf.textHeight + 8;
		tf.x = int((Cs.mcw-tf.width)*0.5);
		tf.y = 9+y-int(tf.textHeight*0.5);

		tf.filters = [];
		tf.alpha = alpha;

		if( alpha < 1 ) tf.blendMode = BlendMode.ADD;
		else tf.filters = [ new DropShadowFilter(1, 90, Gfx.col("green_1"), 1, 0, 0, 100)];

		if(warning) new Blink(tf,40,4,4);
	}
	removeHint() {
		if( this.mcHint == null ) return;
		this.mcHint.parent.removeChild(this.mcHint);
		this.mcHint = null;
	}
	initScroller(str) {
		this.scroll = new Sprite();
		this.scroll.y = Cs.mch - 12;
		this.dm.add(this.scroll, Browser.DP_BG_INTER);
		this.gt = 0;
		this.scrollMod = 0;
		for (let i = 0; i < 3; i++) {
			const f = Snk.getField(0xFFFFFF, 8, -1, "nokia");
			f.text = str;
			f.width = f.textWidth + 3;
			if( this.scrollMod == 0 ) this.scrollMod = int(f.width);
			f.x = this.scrollMod * i;
			this.scroll.addChild(f);
		}
	}
	updateScroller() {
		if(this.scroll == null || this.gt++%2 != 0) return;
		this.scroll.x -= 1;
		if( this.scroll.x <= -this.scrollMod ) this.scroll.x += this.scrollMod;
	}
	displayCentralText(str,align = -1) {
		if( this.centralField != null ) this.centralField.parent.removeChild(this.centralField);

		const f = Snk.getField(0xE0FFCC, 8, align, "nokia");
		f.multiline = true;
		f.wordWrap = true;

		f.x = 100;
		f.y = 94+6;
		f.width = 200;
		f.htmlText = str;
		f.height = f.textHeight + 4;
		this.dm.add(f, Browser.DP_BG_INTER);

		f.filters = [ new DropShadowFilter(1,90,Gfx.col("green_2"),1,0,0,40) ];
		this.centralField = f;

		return f;
	}
	addBut(str,ac) {
		const f = this.centralField;
		const but = new But(str,ac,[Gfx.col("green_2"),Col.brighten(Gfx.col("green_2"),-50)]);
		but.x = Cs.mcw*0.5;
		but.y = f.y + f.height + 8;
		this.dm.add(but, Browser.DP_BG_INTER);
		Filt.glow(but.box, 2, 40, Gfx.col("green_0"));
		this.buts.push(but);
		return but;
	}

	displayWarning(str) {
		this.displayCentralText(str);

		this.addBut(Lang.BUY_CARD,bind(this, this.buyCard));

		this.mojoBox.visible = false;
	}
	buyCard() {
		const url = new URLRequest(Main.domain+"/card");
		Lib.getURL(url,"_self");
	}

	displayNotAvailable() {
		this.displayHint(Lang.BROWSER_MIDNIGHT, 0.2);
	}

	checkHand() {
		const a = [];
		for (const o of this.data._cards) if( o._available ) a.push(Data.CARDS[o._type]);
		return this.getPerfectHand(a,0, 0);
	}
	getPerfectHand(a,hand, sum) {
		if( sum == Cs.MAX_MOJO ) return true;
		if( hand == Cs.MAX_HAND || sum > 9 || a.length == 0 ) return false;

		const b = a.slice();
		if( sum > Cs.MAX_MOJO ) for (const o of a) if(o.mojo > 0) remove(b, o);

		while( b.length > 0 ) {
			const card = b.pop();
			if( card.multi == null ) while( remove(b, card) );
			if( this.getPerfectHand( b, hand + 1, sum + card.mojo ) ) return true;
		}
		return false;
	}

	kill() {
		Lib.current.removeEventListener(Event.ENTER_FRAME, bind(this, this.update));

		if(this.screen.parent!=null)this.screen.parent.removeChild(this.screen);
	}
}
