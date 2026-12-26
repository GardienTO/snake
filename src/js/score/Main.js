import { Gfx } from './Gfx.js';
import { Lang } from '../common/Lang.js';
import { Event, Lib, MouseEvent, Sprite } from '../flash/index.js';
import { ScoreSection } from '../common/Protocol.js';
import { Inter } from './Inter.js';
import { Screen } from '../pix/index.js';
import { Obj } from '../common/compat.js';

export class Main extends Obj {
	static dev = false;

	static MOUSE_IN = false;
	static root = null;
	static MAX = 8;

	static buts = null;
	static screen = null;
	static domain = null;
	static inter = null;

	static main(p) {
		Gfx.init();
		Lang.init();
		Main.root = new Sprite();

		Main.domain = p.dom;
		let data = p.data;
		Main.buts = [];

		if( (data) == 1586 ) {
			Main.dev = true;
			data = { _sections:[ScoreSection.SS_FRIENDS, ScoreSection.SS_GROUP("motion-twin"), ScoreSection.SS_ARCHIVE, ScoreSection.SS_TOP], _me:"Bumdum" };
			for (let i = 0; i < 2; i++) data._sections.push(ScoreSection.SS_DRAFT(i, i));
			data._sections.push(ScoreSection.SS_RAINBOW);
		}

		Main.inter = new Inter(data);

		Main.screen = new Screen(Main.root, Inter.WIDTH*2, Inter.HEIGHT*Main.MAX * 2, 2);
		Lib.current.addChild(Main.screen);
		Lib.current.addEventListener(Event.ENTER_FRAME, Main.update);

		Main.initMouseTracker();
	}

	static update(e) {
		Main.inter.update();
		for (const b of Main.buts) b.update();
		Main.screen.update();
	}
	static initMouseTracker() {
		const mc = Lib.current.stage;
		mc.addEventListener( Event.MOUSE_LEAVE, (e) => { Main.MOUSE_IN = false;}, false, 0, true );
		mc.addEventListener( MouseEvent.MOUSE_MOVE, (e) => { Main.MOUSE_IN = true; }, false, 0, true );
	}
}
