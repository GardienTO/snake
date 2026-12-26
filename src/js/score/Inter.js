import { Sprite } from '../flash/index.js';
import { Main } from './Main.js';
import { Manager } from '../mt/fx/Manager.js';
import { Gfx } from './Gfx.js';
import { Col } from '../mt/Lib.js';
import { Obj, Timer, bind, fields, int, random } from '../common/compat.js';
import { ButText } from './ButText.js';
import { ScoreSection } from '../common/Protocol.js';
import { Lang } from '../common/Lang.js';
import { ButPix } from './ButPix.js';
import { Codec } from '../common/Codec.js';
import { Vig } from './Vig.js';
import { Data } from '../common/Data.js';
import { Snk } from '../common/Snk.js';
import { CardType } from '../common/CardType.js';

export class Inter extends Obj {
	static {
		fields(this, {
			players: null,
			tabIndex: 0,
			tabs: null,
			scrollButs: null,
			vigs: null,
			page: 0,
			groups: null,
			root: null,
			fxm: null,
			data: null,
			activeSection: null,
			tabMax: 0,
		});
	}
	static WIDTH = 440;
	static HEIGHT = 210;

	static MARGIN = 110;
	static TAB_H = 10;

	static PAGE_MAX = 9;
	static me = null;

	construct(data) {
		Inter.me = this;
		this.data = data;
		this.root = new Sprite();
		Main.root.addChild(this.root);
		this.initBg();

		this.fxm = new Manager();

		this.tabIndex = 0;
		this.vigs = [];

		this.initTabs();

		this.initGroups(data._sections);
		this.initScrollButs();

		if( data._sections.length > 0 )this.select(data._sections[0],0);
	}

	initBg() {
		this.root.graphics.beginFill(Gfx.col("green_1"));
		this.root.graphics.drawRect(0, 0, Inter.WIDTH, Inter.HEIGHT);

		this.root.graphics.beginFill(Gfx.col("green_0"));
		this.root.graphics.drawRect(0, 0, Inter.MARGIN, Inter.HEIGHT);

		this.root.graphics.beginFill( 0xFFFFFF );
		this.root.graphics.drawRect(Inter.MARGIN, 0, 1, Inter.HEIGHT);
		this.root.graphics.beginFill( Col.brighten(Gfx.col("green_2"),-50) );
		this.root.graphics.drawRect(Inter.MARGIN + 1, 0, 1, Inter.HEIGHT);

		const ma = Inter.MARGIN + 2;
		this.root.graphics.beginFill(Col.brighten(Gfx.col("green_2"),-40));
		this.root.graphics.drawRect(ma, 0, Inter.WIDTH-ma, Inter.TAB_H);
	}
	initGroups(a) {
		const ec = Math.min((Inter.HEIGHT  / (a.length+1)), 20);
		let y = int((Inter.HEIGHT - (ec * (a.length-1))) * 0.5);

		if( y > 30 ) y = 30;
		if( y < 7 ) y = 7;

		this.groups = [];
		const me = this;
		for (let id = 0, idMax = a.length; id < idMax; id++) {
			const str = this.getSectionName(a[id]);
			const f = () => { me.select(a[id],id); };
			const but = new ButText(f,str);
			this.root.addChild(but);
			but.x = Inter.MARGIN*0.5;
			but.y = y;
			but.setSize(Inter.MARGIN, 12);
			but.textColors[0] = 0xCCFF88;
			but.bgColors = [ Gfx.col("green_0"), Col.brighten( Gfx.col("green_0"), 30), Gfx.col("green_0"), Gfx.col("red_0")];
			but.hBordColors = [ null,null,null,0xFFFFFF];
			y += int(ec);
			Main.buts.push(but);
			this.groups.push(but);
		}
	}
	getSectionName(id) {
		switch(id.i) {
			case ScoreSection.SS_FRIENDS.i: return Lang.SECTION_FRIENDS;
			case ScoreSection.SS_ARCHIVE.i: return Lang.SECTION_ARCHIVE;
			case ScoreSection.SS_TOP.i: return Lang.SECTION_TOP;
			case ScoreSection.SS_RAINBOW.i: return Lang.SECTION_RAINBOW ;
			case ScoreSection.SS_GROUP.i: { const { name: str } = id; return str; }
			case ScoreSection.SS_MY_DRAFT.i: return Lang.SECTION_DRAFT ;
			case ScoreSection.SS_DRAFT.i: { return Lang.TOURNAMENT+" "+ "ABCDEFGHIJKLMNOPQRSTUVWXYZ".charAt(id.n) ; }
		}
	}

	initScrollButs() {
		const me = this;
		this.scrollButs = [];

		for (let n = 0; n < 2; n++) {
			const sens = n * 2 - 1;
			for (let i = 0; i < 2; i++) {
				const a = [];
				for (let k = 0; k < 3; k++) a.push( Gfx.bg.get(k, ["but_scroll", "but_scroll_fast"][i] ) );
				const but = new ButPix( () => { me.incPage((1 + i * 9) * sens); }, a );
				this.root.addChild(but);
				but.x = Inter.WIDTH - 22;
				but.y = Inter.TAB_H+(Inter.HEIGHT - Inter.TAB_H) * 0.5 + ( 59 + i * 31 ) * sens;
				but.scaleY = -sens;
				Main.buts.push(but);
				but.sleepAlpha = 0.5;
				but.setSleep(true);
				this.scrollButs.push(but);
			}
		}
	}
	select(type,id) {
		this.cleanPage();
		for (const g of this.groups) g.setHighlight(false);
		this.groups[id].setHighlight(true);
		this.activeSection = type;

		for (const tab of this.tabs) tab.visible = this.isTabable();

		if( Main.dev ){
			const me = this;
			Timer.delay( () => { me.receiveData(me.getRandomData()); }, 1000 );
		}else {
			const data = {_s : type } ;
			Codec.load(Main.domain + "/selScore", data, bind(this, this.receiveData)) ;
		}
	}
	receiveData(data) {
		this.tous = data._list;
		this.tabMax = 1;
		for (const o of data._list) if( o._score.length > this.tabMax ) this.tabMax = o._score.length;
		this.displayScores(this.tabIndex);
	}
	isTabable() {
		switch(this.activeSection.i) {
			case ScoreSection.SS_ARCHIVE.i: case ScoreSection.SS_TOP.i: case ScoreSection.SS_MY_DRAFT.i: case ScoreSection.SS_RAINBOW.i:
				return false;
			case ScoreSection.SS_DRAFT.i: return false;
			default: return true;
		}
	}

	update() {
		this.fxm.update();
	}
	displayScores(tab) {
		this.page = 0;

		this.tabIndex = tab;
		if( this.tabIndex >= this.tabMax ) this.tabIndex = this.tabMax - 1;
		this.tabs.forEach((t, i) => t.setHighlight(i == this.tabIndex));
		// Un joueur absent d'une période n'y a pas de score
		this.players = this.tous.filter(p => p._score[this.tabIndex]);
		switch(this.activeSection.i) {
			case ScoreSection.SS_ARCHIVE.i:
				this.players.sort(bind(this, this.sortPlayersByReplayId));
				break;
			case ScoreSection.SS_TOP.i:
				this.players.sort(bind(this, this.sortPlayersByScore));
				break;
			default:
				this.players.sort(bind(this, this.sortPlayersByScore));
				this.gotoMe();
				break;
		}
		this.displayPage();
	}
	gotoMe() {
		let id = 0;
		for (const p of this.players) {
			if( p._name == this.data._me ) break;
			id++;
		}
		this.page = int(id / Inter.PAGE_MAX);
	}

	sortPlayersByScore(a, b) {
		const na = a._score[this.tabIndex]._score;
		const nb = b._score[this.tabIndex]._score;
		if( na > nb ) return -1;
		else if( na == nb ) return 0;
		else return 1;
	}
	sortPlayersByReplayId(a, b) {
		const na = a._score[this.tabIndex]._replayId;
		const nb = b._score[this.tabIndex]._replayId;
		if( na > nb ) return -1;
		else if( na == nb ) return 0;
		else return 1;
	}

	displayPage() {
		this.cleanPage();
		const pageMax = int((this.players.length-1) / Inter.PAGE_MAX);

		for (let id = 0, idMax = Inter.PAGE_MAX; id < idMax; id++) {
			const k = this.page * Inter.PAGE_MAX + id;
			if( k >= this.players.length ) break;
			const pl = this.players[k];
			const vig = new Vig(pl, this.tabIndex, k);
			vig.x = Inter.MARGIN + 4 ;
			vig.y = 12 + id * Vig.HEIGHT;
			this.vigs.push(vig);
		}

		for (let i = 0; i < 4; i++) this.scrollButs[i].setSleep( this.page == (i<2?0:pageMax) );
	}
	incPage(inc) {
		this.page += inc;
		const pageMax = int((this.players.length-1) / Inter.PAGE_MAX);
		if( this.page > pageMax ) this.page = pageMax;
		if( this.page < 0 ) this.page = 0;
		this.displayPage();
	}

	cleanPage() {
		while(this.vigs.length > 0) this.vigs.pop().kill();
	}

	initTabs() {
		this.tabs = [];
		const me = this;
		const ww = 100;
		for (let id = 0; id < 3; id++) {
			const str = Lang.TIME_INTERVAL[id];
			const b = new ButText( () => { me.selectTab(id); }, str );
			b.x = Inter.MARGIN+2+(id+0.5)*ww;
			b.y = int(Inter.TAB_H*0.5);
			b.setSize(ww, Inter.TAB_H);
			b.bgColors = [ Gfx.col("green_2"), Gfx.col("green_1"), Gfx.col("green_2"), Gfx.col("green_1") ];
			b.textColors = [ Gfx.col("green_1"), Gfx.col("green_2"), Gfx.col("green_1"), 0xFFFFFF ];
			this.root.addChild(b);
			Main.buts.push(b);
			this.tabs.push(b);
		}
		this.tabs[this.tabIndex].setHighlight(true);
	}
	selectTab(id) {
		if( !this.isTabable() ) return;
		const tab = this.tabs[id];
		for (const t of this.tabs)t.setHighlight(false);
		tab.setHighlight(true);
		this.cleanPage();
		this.displayScores(id);
	}

	getRandomPseudo() {
		const a = ["Dark", "White", "Snow", "Red","Deep","Black","Fried","Fun", "Kiki", "Lolo", "Mimi", "Nana", "Super", "Ultra", "Giga", "Extra", "Mega"];
		const b = ["Boss","Bison","Sangoku","Neo","Bouzig","Shiva","City","Hunter","Warrior","Saya","Surfer","Skater","Poutre","Blaster","Killer","Ninja","Shinobi","Kikou"];
		const c = ["du95", "2000", "33", "2010", "2009", "2008", "2007", "2006", "2004", "92", "93", "94"];

		let name = a[random(a.length)] + b[random(b.length)];
		if( random(5) == 0 ) name += c[random(c.length)];

		return name;
	}
	getRandomData() {
			const data = { _list:[] };
			for (let i = 0; i < 64; i++) {
				const o = {
					_name:this.getRandomPseudo(),
					_avatar:"hale.gif",
					_score:[],
				};

				let max = 3;
				if( this.activeSection == ScoreSection.SS_ARCHIVE ) max = 1;

				for (let i = 0, iMax = max; i < iMax; i++) {
					const data = { _score:random(1200) * 50, _cards:[], _replayId:random(140000) };
					let max = 2;
					while ( max < 6 && random(2) == 0 ) max++;

					max = Data.getCardMax();

					for (let k = 0, kMax = max; k < kMax; k++) data._cards.push( Snk.getEnum(CardType,random(max)) );
					o._score.push(data);
				}
				data._list.push(o);
			}
			data._list[random(data._list.length)]._name = "Bumdum";
			return data;
	}
}
