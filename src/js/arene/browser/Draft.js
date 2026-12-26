import { Timer, bind, fields, int, random, remove } from '../../common/compat.js';
import { DraftCmd, DraftMsg, DraftStep } from '../../common/Protocol.js';
import { Lang } from '../../common/Lang.js';
import { Data } from '../../common/Data.js';
import { Cs } from '../Cs.js';
import { Browser } from '../Browser.js';
import { Gfx } from '../Gfx.js';
import { Main } from '../Main.js';
import { BlendMode, DropShadowFilter, ExternalInterface, GlowFilter, Sprite } from '../../flash/index.js';
import { Col, Filt, Num } from '../../mt/Lib.js';
import { Element } from '../../pix/index.js';
import { Codec } from '../../common/Codec.js';
import { HandCard } from './HandCard.js';
import { Tween } from '../../mt/fx/Tween.js';
import { Sleep } from '../../mt/fx/Sleep.js';
import { Avatar } from '../../common/Avatar.js';
import { McSquare } from '../../common/McSquare.js';
import { But } from '../But.js';

const DisplayMode = {
	DM_SUBSCRIBE: 0,
	DM_DRAFT: 1,
	DM_SCORE: 2,
};

export class Draft extends Browser {
	static {
		fields(this, {
			now: NaN,
			wait: false,
			read: false,
			slots: null,
			mySlot: null,
			protocol: null,
			pingTimer: null,
			lastPing: null,
			draftTimer: null,
		});
	}

	construct(data) {
		super.construct(data);

		this.action = bind(this, this.updateDraft);

		this.mojoBox.visible = false;
		this.mojoMin = 1;
		this.slots = [];

		switch( data._draft._step.i ) {
			case DraftStep.DST_WAIT.i:
				this.displayDraftRules();
				this.displayPrizes();
				break;

			case DraftStep.DST_SUBSCRIBE.i: {
				this.displayDraftRules();
				this.displayPrizes();
				this.displayCentralText( Lang.DRAFT_DESC_OPEN);

				const poor = data._tokens != null && data._tokens() < Data.DRAFT_COST;
				const but = this.addBut(poor ? Lang.NOT_ENOUGH_TOKEN : Lang.I_SUBSCRIBE, poor ? null : bind(this, this.subscribe));
				if( poor ) {
					but.colors = [0x9AA693, 0x7C8776];
					but.out();
				}
				but.addNote(String(Data.DRAFT_COST), true);
				but.x -= 20;

				for (const dp of data._draft._players) {
					const data = { _data:dp, _cards:0, _packs:0, _score:0, _cardDetails:[], _per:null };
					this.addSlot(data,DisplayMode.DM_SUBSCRIBE);
				}
				break;
			}

			case DraftStep.DST_DRAFT.i:
				this.initNav();
				this.displayDraftTimer();
				this.connect();
				break;

			case DraftStep.DST_PLAY.i: { const { players } = data._draft._step;
				this.initNav();
				this.mojoBox.visible = true;
				const a = players.slice();
				a.sort(bind(this, this.sortByScore));

				for (const pl of players) {
					let num = 1;
					for (const pl2 of a) {
						if( pl2 == pl ) break;
						else num++;
					}
					this.addSlot(pl, DisplayMode.DM_SCORE, num);
				}
				this.displayDraftTimer();
				break;
				}
		}
	}
	sortByScore(a, b) {
		if( a._score > b._score ) return -1;
		return 1;
	}
	cleanMess() {
		while(this.handCards.length > 0) this.handCards[0].kill();
		while(this.hand.length > 0) this.hand[0].kill();
		while(this.slots.length > 0 ) this.slots.pop().base.visible = false;
	}

	displayDraftRules() {
		this.initScroller(Lang.rep(Lang.DRAFT_TEASING, String(Data.DRAFT_TIME_OPEN), String(Data.DRAFT_TIME_CLOSE) ) );
		this.scroll.y = 71+6;

		const ma = 16;
		const f = Cs.getField(0x888888, 8, -1, "nokia");
		f.multiline = true;
		f.wordWrap = true;
		f.x = ma;
		f.y = 7;
		f.width = Cs.mcw-2*ma;
		f.htmlText = Lang.DRAFT_RULES;
		f.height = f.textHeight+6;
		this.dm.add(f, 1);
	}
	displayDraftTimer() {
		const f = Cs.getField(0xFFFFFF, 8, -1, "nokia");
		this.dm.add(f, Browser.DP_BG_INTER);
		f.width = 120;
		f.x = Cs.mcw-f.width;
		f.y = 95; // sous la bande claire : à 88 comme à l'origine, le haut du texte s'y perdait
		f.text = "!!";
		f.textColor = Gfx.col("green_0");
		this.draftTimer = f;
	}
	displayAbort() {
		this.cleanMess();
		this.displayCentralText(Lang.ABORT, 0);
		this.addBut(Lang.QUIT, Main.refresh);
	}
	displayDisconnect() {
		this.cleanMess();
		this.displayCentralText(Lang.DISCONNECT, 0);
		this.addBut(Lang.RECONNECT, Main.refresh);
	}

	displayPrizes() {
		const sp = new Sprite();
		sp.x = 10;
		sp.y = 88+10+6;
		this.dm.add(sp, 10);
		const ww = 70;

		const green = Gfx.col("green_0");
		let textColor = Col.brighten(green, 60);
		textColor = 0xFFFFFF;
		let y = 0;
		let red = 0xFE7878;
		for (let i = 0; i < 4; i++) {
			if( i == 0 ) {
				const f = Cs.getField(0xFFFFFF, 8, -1, "nokia");
				f.text = Lang.PRIZES;
				f.x = 1;
				sp.addChild(f);
			}else {
				const f = Cs.getField(textColor,8,-1,"nokia");
				f.x = 1;
				f.y = y;
				f.text = Lang.POS[i-1] + ">";
				const f2 = Cs.getField(textColor, 8, 1, "nokia");
				f2.x = f.x;
				f2.y = y;
				f2.width = ww-12;
				f2.text = String(Data.DRAFT_PRIZES[i-1]);
				f.alpha = f2.alpha = 1;
				f.blendMode = f2.blendMode = BlendMode.OVERLAY;

				const icon = new Element();
				icon.drawFrame(Gfx.main.get("icon_token"),0,0);
				icon.x = f2.x+f2.width;
				icon.y = f2.y+2;
				sp.addChild(icon);

				sp.addChild(f);
				sp.addChild(f2);
			}
			red = Col.brighten(red, -20);
			sp.graphics.beginFill(red );
			sp.graphics.drawRect(0, y, ww, 12);
			sp.graphics.endFill();

			y += 12;
		}
		sp.filters = [new DropShadowFilter(2,225,0,0.25,0,0)];
	}

	updateDraft() {
		this.now = Main.now();

		const ddr = this.data._draft;
		const timeLeft = ddr._timeLimit - this.now;

		if( timeLeft <= 0 ) {
			return;
		}

		switch( ddr._step.i ) {
			case DraftStep.DST_WAIT.i:
				this.displayCentralText( Lang.rep(Lang.DRAFT_DESC_CLOSE, String(Data.DRAFT_PLAYER_MAX), String(Data.DRAFT_TIME_OPEN), String(Data.DRAFT_TIME_CLOSE), Cs.formatTime(timeLeft)));
				break;

			case DraftStep.DST_SUBSCRIBE.i: {
				const left = String( Data.DRAFT_PLAYER_MAX - this.data._draft._players.length );
				this.displayCentralText( Lang.rep(Lang.DRAFT_DESC_OPEN, Cs.formatTime(timeLeft), left ));
				break;
}

			case DraftStep.DST_DRAFT.i: {
				if( !this.wait ) this.updateSelection();
				for (const slot of this.slots) this.majSlotChrono(slot);
				this.draftTimer.visible = this.slots.length < Data.DRAFT_PLAYER_MAX;
				break;
				}

			case DraftStep.DST_PLAY.i: {
				this.updateSelection();
			break;
				}
		}

		if( this.draftTimer != null ) this.draftTimer.text = Lang.DRAFT_LEFT_TIME +" "+Cs.formatTime( timeLeft );

		for (const hc of this.handCards) hc.update();
	}
	majCentralInstruction() {
		if( this.read ) return;

		const dif = Data.DRAFT_PLAYER_MAX - this.slots.length;
		if( dif > 0 ) {
			this.displayCentralText(Lang.rep(Lang.WAITING_NEW_PLAYERS,String(dif)));
			this.setTitle(Lang.PLEASE_WAIT) ;
			return;
		}

		if( this.mySlot.data._packs > 0 ) {
			this.displayCentralText(Lang.PLEASE_WAIT,0);
			this.setTitle(Lang.PLEASE_WAIT) ;
			return;
		}

		let name = "nobody";
		for (let i = 0, iMax = Data.DRAFT_PLAYER_MAX; i < iMax; i++) {
			const slot = this.getNextSlot(this.mySlot, -(1 + i));
			if( slot.data._packs > 0 ) {
				name = slot.data._data._name;
				break;
			}
		}
		this.displayCentralText(Lang.WAITING_FOR_PLAYER+name);
		this.setTitle(Lang.PLEASE_WAIT) ;
	}

	setTitle(t) {
		ExternalInterface.call("_title", t) ;
	}

	connect() {
		this.displayCentralText(Lang.SERVER_CONNECT, 0);
		this.wait = false;
		this.read = false;

			this.protocol = Codec.connect(this.data._draft._serverUrl, DraftCmd.CMD_HELLO, bind(this, this.receive)) ;
			this.pingTimer = new Timer(10000) ;
			this.pingTimer.run = bind(this, this.nextPing);
	}

	nextPing() {
		if( this.lastPing != null ) {
			this.displayDisconnect();
			this.pingTimer.stop() ;
			try {
			this.protocol.close() ;
			} catch {}
			return;
		}
		this.lastPing = random(0x10000);
		Codec.send(this.protocol, this.data._draft._serverUrl, DraftCmd.CMD_PING(this.lastPing)) ;
	}

	receive(msg) {
		switch(msg.i) {
			case DraftMsg.MSG_INIT.i: { const { cards, players: pl } = msg;
				for (const data of pl) {
					const slot = this.addSlot(data, DisplayMode.DM_DRAFT);
					if( slot.data._per != null ) this.startChrono(slot, data._per);
				}
				const a = [];
				for (const type of cards) a.push( { _type:type, _available:true } );
				this.nav.set(a);

				this.majCentralInstruction() ;
				break;
			}

			case DraftMsg.MSG_PACK.i: { const { a: cards, to, expiry: per } = msg;
				if (this.mySlot.data._data._id != to)
					return ;

				this.read = true;
				this.displayCentralText("");
				const from = this.getSlotCenter(this.mySlot.id, -1);
				let sleep = 0;
				for (const type of cards) {
					const hc = new HandCard( { _type:type, _available:true } );
					hc.x = from.x;
					hc.y = from.y;
					hc.moveToHand();
					hc.setSleep(sleep);
					sleep += 3;
				}
				for (const hc of this.hand) hc.moveToHand();

				this.startChrono(this.mySlot, per);

				this.setTitle(Lang.DRAFT_CHOOSE) ;
				break;
			}

			case DraftMsg.MSG_PICK.i: { const { type, by: to } = msg;
				if (this.mySlot.data._data._id != to)
					return ;

				for (const hc of this.hand) if( hc.data._type == type ) this.selectCard(hc);
				if( this.wait ) this.wait = false;
				break;
				}

			case DraftMsg.MSG_PASS.i: { const { pid, to, cards } = msg;

				const slot = this.getSlot(pid);
				if( slot!=this.mySlot )this.pick(slot);

				if( pid == this.mySlot.data._data._id ) return;
				if( to == this.mySlot.data._data._id && this.mySlot.data._packs == 0 ) return;

				const from = this.getSlotCenter(slot.id, 0);
				const next = this.getSlotCenter(slot.id, 1);

				for (let i = 0, iMax = cards; i < iMax; i++) {
					const card = new Element();
					card.drawFrame(Gfx.main.get("medium_card"));
					card.x = from.x;
					card.y = from.y;

					this.dm.add(card, 5);

					const e = new Tween(card, next.x, next.y);
					e.setSin(10);
					e.curveInOut();
					e.onFinish = bind(card, card.kill) ;

					new Sleep(e, (cards - i) * 5 );
				}
break;
				}

			case DraftMsg.MSG_NEW_PLAYER.i: { const { data } = msg;

				this.addSlot(data,DisplayMode.DM_DRAFT);
				this.majCentralInstruction();
				break;
				}

			case DraftMsg.MSG_END_DRAFT.i:
				Main.refresh();
				break;

			case DraftMsg.MSG_MULTI.i: { const { m: msgs } = msg;
				for (const m of msgs)
					this.receive(m) ;
				break;
			}

			case DraftMsg.MSG_PINGED.i: { const { id } = msg;
				if (this.lastPing == id)
					this.lastPing = null ;
				break;
					}

			case DraftMsg.MSG_ABORTED.i:
				this.displayAbort();
				break;

			case DraftMsg.MSG_OK.i: break;

			default: break;
		}
	}
	send(msg,f) {
		this.wait = true;

			Codec.send(this.protocol, this.data._draft._serverUrl, msg) ;
	}

	getSlot(pid) {
		for (const sl of this.slots) if( sl.data._data._id == pid ) return sl;
		return null;
	}

	pick(slot) {
		slot.data._cards++;
		slot.data._packs--;
		this.majSlot(slot);

		const slot2 = this.getNextSlot(slot);
		slot2.data._packs++;
		this.majSlot(slot2);

		if( slot.data._packs > 0 ) this.startChrono(slot,this.now + Data.getDraftPickTime(10-slot.data._cards) );
		else this.stopChrono(slot);

		if( slot2.data._packs == 1 ) this.startChrono(slot2,this.now + Data.getDraftPickTime(10-slot2.data._cards) );

		this.majCentralInstruction();
	}

	getNextSlot(slot,inc = 1) {
		return this.slots[int(Num.sMod(slot.id + inc,Data.DRAFT_PLAYER_MAX)) ];
	}

	subscribe() {
		this.buts.pop().kill();
		this.displayCentralText(Lang.PLEASE_WAIT,0);
		this.action = null;

			this.protocol = Codec.connect(this.data._draft._serverUrl, DraftCmd.CMD_SUBSCRIBE(this.data._draft._pKey), bind(this, this.subscribeRecept)) ;
	}
	subscribeRecept(data) {
		const th = this ;
		const errFunc = (fmoney, ffull, fconnect) => {
			let str = Lang.col(Lang.DRAFT_SUBSCRIBE_ERROR[0],"#FF4444");
			if( fmoney ) str += "\n\n"+Lang.DRAFT_SUBSCRIBE_ERROR[1];
			if( ffull ) str += "\n\n"+Lang.DRAFT_SUBSCRIBE_ERROR[2];
			if( fconnect ) str += "\n\n"+Lang.DRAFT_SUBSCRIBE_ERROR[2];
			th.displayCentralText(str);
			Timer.delay( Main.refresh, 4000 );
		};

		switch(data.i) {
			case DraftMsg.MSG_SUBSCRIBE.i: { const { ok, nomoney, full } = data;
				if( ok )
					Main.refresh();
				else
					errFunc(nomoney, full, false) ;
				break;
			}
			default:
				errFunc(false, false, true) ;
				break;
		}
	}

	static SLOT_WIDTH = 60;
	static SLOT_HEIGHT = 43;

	newPlayerSlot( data, id, dmo, pos ) {
		const ww = Draft.SLOT_WIDTH;
		const hh = Draft.SLOT_HEIGHT;

		const base = new Sprite();
		this.dm.add(base, Browser.DP_CARDS);

		let th = 10;
		if( dmo == DisplayMode.DM_SCORE ) th *= 2;
		const avs = hh - th;

		const slot = { base:base, data:data, av:null, fields:[], id:id, dmo:dmo, avs:avs, shade:null, nextAutoPick:null };

		const gfx = base.graphics;
		const c = id / Data.DRAFT_PLAYER_MAX;
		const color = Col.getRainbow((0.5+c*0.8)%1);
		gfx.beginFill(color);
		gfx.drawRect(0,0, ww, hh);
		gfx.endFill();
		gfx.beginFill(Col.brighten(color,-80));
		gfx.drawRect(0, 0, ww, 10);
		gfx.endFill();

		if( dmo == DisplayMode.DM_SCORE ) {
			gfx.beginFill(Col.brighten(color,-40));
			gfx.drawRect(0, 10, ww, 10);
			gfx.endFill();

			const f = Cs.getField(Col.brighten(color,80), 8, -1, "nokia");
			f.y = 8;
			f.htmlText = Lang.col(pos+"> ", "#FFFFFF") + data._score;
			base.addChild(f);
		}

		Filt.glow(base, 2, 40, 0xFFFFFF);

		const f = Cs.getField(Col.brighten(color,140), 8, -1, "nokia");
		f.text = data._data._name;
		f.y = -2;
		base.addChild(f);

		slot.av = new Avatar(avs, data._data._avatar );
		slot.av.y = th;
		base.addChild(slot.av);

		slot.shade = new McSquare();
		slot.base.addChild(slot.shade);
		slot.shade.scaleX = slot.avs / 100;
		slot.shade.scaleY = slot.shade.scaleX;
		slot.shade.stop();

		slot.shade.y = th;
		Col.setColor(slot.shade,color,-40);
		slot.shade.alpha = 0.75;
		let frames = [0, 1, 2];
		if( dmo == DisplayMode.DM_SCORE ) frames = [0, 2];

		for (let i = 0, iMax = frames.length; i < iMax; i++) {
			const el = new Element();
			el.drawFrame(Gfx.main.get(frames[i], "icon_draft"),0,0);
			el.x = avs + 1 ;
			el.y = th + 1 +i * 11;

			const f = Cs.getField(0xFFFFFF, 8, -1, "nokia");
			f.y = el.y -2;
			f.filters = [ new GlowFilter(0, 0.1, 2, 2, 40) ];
			slot.fields.push(f);

			base.addChild(el);
			base.addChild(f);
		}

		if( dmo == DisplayMode.DM_SCORE ){
			const but = new But();
			but.x = ww * 0.5;
			but.setTransp(ww, hh);
			slot.base.addChild(but);
			const me = this;
			but.actionOver = () => { me.displayPlayerCards(slot); };
			but.actionOut = bind(this, this.displayMyCards);
			this.buts.push(but);
		}
		this.majSlot(slot);

		return slot;
	}
	addSlot(data,dmo,pos) {
		const slot = this.newPlayerSlot(data, this.slots.length, dmo,pos);
		this.slots.push(slot);
		pos = this.getSlotTrgPos(slot.id);
		slot.base.x = pos.x;
		slot.base.y = pos.y+80;

		if( data._data._id == this.data._me._id ) this.mySlot = slot;

		for (const slot of this.slots) {
			const p = this.getSlotTrgPos(slot.id);
			new Tween(slot.base, p.x, p.y).curveInOut();
		}

		return slot;
	}
	getSlotTrgPos(id) {
		const max = this.slots.length;
		const ec = 6;
		const mx = int((Cs.mcw -( Draft.SLOT_WIDTH * max + ec * (max - 1)))*0.5);
		return {
			x : mx+(Draft.SLOT_WIDTH+ec) * id,
			y : Cs.mch - (Draft.SLOT_HEIGHT + ec),
		};
	}
	majSlot(slot) {
		const data = slot.data;
		let a = [ data._cards, data._packs, data._data._rank * 0.1 ];
		if( slot.dmo == DisplayMode.DM_SCORE ) a = [ data._cards, data._data._rank * 0.1 ];
		for (let i = 0, iMax = a.length; i < iMax; i++) {
			const f = slot.fields[i];
			const str = String(a[i]);
			f.text = str.substr(0, 3);
			const ma = 6;
			const ww = int((Draft.SLOT_WIDTH - (slot.avs+ma))*0.5);
			f.x = slot.avs+ ma +ww -int(f.textWidth * 0.5);
		}
	}

	startChrono(slot,n) {
		slot.nextAutoPick = n;
		Col.setPercentColor(slot.av, 0, 0 );
	}
	stopChrono(slot) {
		slot.nextAutoPick = null;
		slot.shade.gotoAndStop(1);
		Col.setPercentColor(slot.av, 0, 0 );
	}

	majSlotChrono(slot) {
		if( slot.nextAutoPick == null ) return;

		const timeLeft = slot.nextAutoPick- this.now;
		const timeMax = Data.getDraftPickTime(10 - slot.data._cards);
		let c = 1-timeLeft / timeMax;
		c = Num.mm(0, c, 1);

		slot.shade.gotoAndStop(int(c * 160) + 1);
	}

	displayPlayerCards(slot) {
		this.displayHint("les cartes de " + slot.data._data._name);
		this.nav.set(slot.data._cardDetails);
	}
	displayMyCards() {
		this.displayHint("");
		this.nav.set(this.data._cards);
	}

	click(e) {
		switch(this.data._draft._step.i) {
			case DraftStep.DST_DRAFT.i:
				if( this.wait || !this.read ) return;
				if( this.selection != null ) {
					this.send( DraftCmd.CMD_CHOOSE(this.selection.data._type) );
				}
				break;
			case DraftStep.DST_PLAY.i:
				super.click(e);
				break;
			default: break;
		}
	}
	selectCard(card) {
		this.read = false;
		this.pick(this.mySlot);
		this.removeCard(card);

		const next = this.getSlotCenter(this.mySlot.id, 1);
		const a = this.hand.slice();
		for (const hc of a) {
			if( hc == card ) continue;
			hc.moveTo(next.x,next.y);
			remove(this.hand, hc);
			this.handCards.push(hc);
			hc.onDest = bind(hc, hc.kill);
		}
	}

	getHandY() {
		return super.getHandY() - 19;
	}
	getSlotCenter(id, inc) {
		const slot = this.slots[int(Num.sMod(id + inc,Data.DRAFT_PLAYER_MAX)) ];
		return {x:slot.base.x+Draft.SLOT_WIDTH*0.5,y:slot.base.y+Draft.SLOT_HEIGHT*0.5};
	}

	initFade() {
		super.initFade();

		this.draftTimer.visible = false;

		let sleep = 0;
		for (const sl of this.slots) {
			const e = new Tween( sl.base, sl.base.x, sl.base.y + 100 );
			e.curveIn(2);
			new Sleep(e, (sl == this.mySlot)?18:sleep);
			this.dm.over(sl.base);
			sleep++;
		}
	}

	displayNotAvailable() {
		this.displayHint(Lang.DRAFT_CARD_NOT_AVAILABLE, 0.2);
	}
}
