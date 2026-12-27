import { Event, Lib, URLRequest, host } from '../flash/index.js';
import { bind, random } from '../common/compat.js';
import { Codec } from '../common/Codec.js';
import { Lang } from '../common/Lang.js';
import { Snk } from '../common/Snk.js';
import { DepthManager } from '../mt/DepthManager.js';
import { DEMO } from './demos.js';
import { Game } from './Game.js';
import { Build } from './browser/Build.js';
import { Draft } from './browser/Draft.js';
import { Gfx } from './Gfx.js';
import { Fruit } from './Fruit.js';
import { Bonus } from './Bonus.js';
import { Part } from './Part.js';
import { BloodDrop } from './part/BloodDrop.js';
import { Line } from './part/Line.js';
import { Globule } from './part/Globule.js';
import { Replay } from './Replay.js';
import { Battery } from './fx/Battery.js';
import { BlackHole } from './fx/BlackHole.js';
import { Brake } from './fx/Brake.js';
import { Chausson } from './fx/Chausson.js';
import { Soap } from './fx/Soap.js';
import { Smiley } from './fx/Smiley.js';
import { Rune } from './fx/Rune.js';
import { MagicPowder } from './fx/MagicPowder.js';
import { Seer } from './fx/Seer.js';
import { Wotp } from './fx/Wotp.js';
import { Brandy } from './fx/Brandy.js';
import { Bounty } from './fx/Bounty.js';
import { Flag } from './fx/Flag.js';
import { Magnet } from './fx/Magnet.js';
import { MouseString } from './fx/MouseString.js';
import { Virus } from './fx/Virus.js';

export class Main {
	static root = null;
	static dm = null;
	static game = null;
	static dt = 0;
	static domain = '';
	static subscribe = '';
	static slogan = null;
	static bdata = null;
	static demoId = null;
	static replay = null;

	static init() {
		Main.root = Lib.current;
		Main.dm = new DepthManager(Main.root);
		Fruit.init();
		Gfx.init();
		Lang.init();
	}
	static main(p) {
		Main.domain = p.dom ?? '';
		Main.subscribe = p.sub ?? '';
		Main.slogan = p.slogan ?? null;
		host.tap = (x, y) => Main.game?.tap(x, y) ?? false;
		Main.dt = p.time ? p.time - Date.now() : 0;
		Main.init();
		if (p.mode === 'demo') Main.launchDemo();
		else if (p.mode === 'replay') Main.replay = new Replay(p.data);
		else {
			Main.bdata = p.data;
			if (p.data._draft == null) new Build(p.data);
			else new Draft(p.data);
		}
	}
	static launchGame(id, cards, sid, rec, demo, version) {
		const previous = Main.game;
		if (previous != null) {
			Main.root.removeEventListener(Event.ENTER_FRAME, bind(previous, previous.updateAll));
			previous.kill();
		}
		Snk.exactCos = !!demo;
		const g = new Game(id, cards, sid, rec, demo, version);
		Main.game = g;
		Main.root.addEventListener(Event.ENTER_FRAME, bind(g, g.updateAll));
	}
	static launchDemo() {
		if (Main.demoId == null) Main.demoId = random(DEMO.length);
		Main.demoId = (Main.demoId + 1) % DEMO.length;
		const d = DEMO[Main.demoId];
		Main.launchGame(d._id, d._hand, d._sid, d._rec, true);
	}
	static refresh() {
		Codec.displayError = () => { };
		Lib.getURL(new URLRequest(Main.domain), '_self');
	}
	static now() {
		return Date.now() + Main.dt;
	}
	// Remet à neuf ce que les parties modifient hors de leur objet Game : sans cela, un replay relancé ne donnerait pas la même partie
	static clear() {
		Main.emptyPools();
		Fruit.init();
		for (const c of [Battery, BlackHole, Brake, Chausson, Soap]) c.ACTIVE = false;
		for (const c of [Rune, MagicPowder, Seer]) c.LIST = [];
		Smiley.list = [];
		MagicPowder.MAX = Part.INIT_ID = 0;
		Wotp.GRAVEYARD = [];
		Brandy.DECAL = { x: 0, y: 0 };
		for (const c of [Bounty, Flag, Magnet, MouseString, Virus]) c.me = null;
		Virus.tag = Virus.board = null;
	}
	static emptyPools() {
		for (const c of [Part, Bonus, Fruit, BloodDrop, Line, Globule]) c.POOL = [];
	}
}
