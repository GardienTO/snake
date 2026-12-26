import { Gfx } from './Gfx.js';
import { Lang } from '../common/Lang.js';
import { Event, Lib, MouseEvent, Sprite } from '../flash/index.js';
import { Obj, int, random } from '../common/compat.js';
import { DFruit } from '../common/DFruit.js';
import { Vig } from './Vig.js';
import { Screen } from '../pix/index.js';
import { Snk } from '../common/Snk.js';
import { But } from './But.js';

export class Main extends Obj{
	static MOUSE_IN = false;

	static MAX = 8;
	static COLUMNS = 2;
	static MARGIN = 2;
	static mcw = 440;
	static mch = 212;

	static PAGE_MAX = 0;
	static LEFT_MARGIN = 0;

	static root = null;
	static vigs = null;
	static buts = null;
	static page = 0;
	static data = null;
	static fieldPage = null;

	static screen = null;

	static main(p) {
		Gfx.init();
		Lang.init();

		Main.root = new Sprite();
		Main.root.graphics.beginFill(0xFFFFFF);
		Main.root.graphics.drawRect(0, 0, Main.mcw, Main.mch);

		let fp;
		if( p.data != null ) {
			fp = p.data;
		}else {
			fp = { _list:[] };
			for (let i = 0; i < 301; i++) fp._list.push(random(10));
		}

		Main.data = [];
		for (let id = 0, idMax = DFruit.MAX; id < idMax; id++) Main.data.push( { id:id, num:fp._list[id] } );
		Main.data.sort(Main.sortData);

		Main.PAGE_MAX = int(DFruit.MAX / Main.MAX);
		Main.LEFT_MARGIN = int((Main.mcw - (Main.COLUMNS * Vig.WIDTH + (Main.COLUMNS - 1) * Main.MARGIN)) * 0.5);

		Main.screen = new Screen(Main.root, Main.mcw*2, Main.mch*2 , 2);
		Lib.current.addChild(Main.screen);

		Main.vigs = [];
		Main.page = 0;
		Main.initMouseTracker();
		Main.initButtons();
		Main.displayPage();

		Lib.current.addEventListener(Event.ENTER_FRAME, Main.update);
	}

	static update(e) {
		for (const b of Main.buts) b.update();
	}

	static initButtons() {
		Main.fieldPage = Snk.getField(0xCCCCCC, 8, -1, "nokia");
		Main.fieldPage.x = Main.mcw * 0.5 - 30;
		Main.fieldPage.y = Main.mch - 11;
		Main.root.addChild(Main.fieldPage);

		const mid = Main.mcw * 0.5;
		Main.buts = [];
		for (let i = 0; i < 2; i++) {
			for (let n = 0; n < 2; n++) {
				const sens = n * 2 - 1;
				const frames = [];
				for (let k = 0; k < 3; k++) frames.push(Gfx.bg.get(k+i*3, "arrow"));

				const f = () => { Main.incPage(sens * (1 + (1-i) * 9) ); };
				const b = new But(f, frames);
				b.scaleX = sens;
				Main.buts.push(b);
				Main.root.addChild(b);
				b.x = mid + sens * (185 + i * 32);
				b.y = Main.mch - 6;
			}
		}
	}

	static incPage(inc) {
		Main.page += inc;
		if( Main.page < 0 ) Main.page = 0;
		if( Main.page > Main.PAGE_MAX ) Main.page = Main.PAGE_MAX;
		Main.displayPage();
	}
	static displayPage() {
		while(Main.vigs.length > 0) Main.vigs.pop().kill();

		const line = 4;
		const max = Main.MAX;

		for (let n = 0, nMax = max; n < nMax; n++) {
			const i = Main.page * max + n;
			if( i >= DFruit.MAX ) continue;
			const o = Main.data[i];
			const vig = new Vig(o.id, o.num);
			vig.x = Main.LEFT_MARGIN + int( n / line)*(Vig.WIDTH+Main.MARGIN);
			vig.y = ( n % line) * (Vig.HEIGHT + Main.MARGIN);
			Main.vigs.push(vig);
		}

		Main.fieldPage.text = Lang.PAGE+" " + (Main.page+1) + " / " + (Main.PAGE_MAX+1);
		Main.screen.update();
	}

	static sortData(a, b) {
		const ra = DFruit.LIST[a.id].rank;
		const rb = DFruit.LIST[b.id].rank;
		if( ra < rb ) return -1;
		return 1;
	}

	static initMouseTracker() {
		const mc = Lib.current.stage;
		mc.addEventListener( Event.MOUSE_LEAVE, (e) => { Main.MOUSE_IN = false;}, false, 0, true );
		mc.addEventListener( MouseEvent.MOUSE_MOVE, (e) => { Main.MOUSE_IN =true;}, false, 0, true );
	}
}
