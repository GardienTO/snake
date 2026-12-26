import { BlendMode, Sprite } from '../../flash/index.js';
import { Stage } from '../Stage.js';
import { Cs } from '../Cs.js';
import { Filt } from '../../mt/Lib.js';
import { fields, int } from '../../common/compat.js';
import { Fruit } from '../Fruit.js';
import { Data } from '../../common/Data.js';
import { Lang } from '../../common/Lang.js';
import { CardFx } from './CardFx.js';

export class Scanner extends CardFx {
	static {
		fields(this, {
			box: null,
			grid: null,
			stats: null,
			field: null,
			title: null,
			flip: 0,
		});
	}

	construct(ca) {
		super.construct(ca);
		this.flip = 0;
	}

	update() {
		super.update();
		this.flip++;
		const near = this.sn.getNearestFruit();
		this.majScan(near);

		if ( !this.card.active ) this.vanish();
	}

	majScan(fr) {
		if( this.box == null ) {
			this.box = new Sprite();
			Stage.me.dm.add( this.box, Stage.DP_FX );

			this.grid = new Sprite();
			Stage.me.dm.add(this.grid, Stage.DP_FX);
			this.grid.alpha = 0.75;
			this.grid.blendMode = BlendMode.ADD;

			this.field = Cs.getField(0xFFFFFF,8,0);
			this.field.width = 30;

			this.title = Cs.getField(0xFFFFFF,8,0);
			this.title.width = 100;

			this.box.addChild(this.field);
			this.box.addChild(this.title);

			this.stats = new Sprite();
			this.box.addChild(this.stats);

			Filt.glow(this.grid, 2, 1, 0x226600);
			Filt.glow(this.box, 2, 1, 0x228800);
		}
		if( fr == null ) {
			this.box.visible = false;
			return;
		}

		this.box.visible = true;
		this.box.x = int(fr.x);
		this.box.y = int(fr.y);
		this.grid.x = this.box.x;
		this.grid.y = this.box.y;

		this.grid.graphics.clear();
		this.grid.graphics.lineStyle(1, 0xFFFFFF);
		const r = fr.box.clone();
		r.inflate(2, 2);

		const dif = 9 - (r.height + r.y);
		if( dif > 0 ) r.inflate(dif,dif);

		this.grid.graphics.drawRect( r.x, r.y, r.width, r.height );

		this.grid.graphics.lineStyle(1, 0xFFFFFF,0.15);
		const ec = 3;
		const xmax = int(r.width / ec);
		for (let x = 0, xMax = xmax; x < xMax; x++) {
			const px = r.x + x * ec;
			this.grid.graphics.moveTo(px,r.y);
			this.grid.graphics.lineTo(px,r.y+r.height);
		}
		const ymax = int(r.height / ec);
		for (let y = 0, yMax = ymax; y < yMax; y++) {
			const py = r.y + y * ec;
			this.grid.graphics.moveTo(r.x,py);
			this.grid.graphics.lineTo(r.x+r.width,py);
		}

		const side = (fr.x < Stage.me.width * 0.5)?0:1;

		this.field.text = String(fr.data.score);
		const sc = int( Fruit.getAverageScore(fr.data.rank)*fr.data.score * 0.1 );
		this.field.text = String(sc);
		this.field.width = this.field.textWidth + 4;
		this.field.y = r.y - 2;

		const name = Data.TEXT[Fruit.getId(fr.data.rank)].fruit;
		this.title.text = Lang.killLatin(name).toUpperCase();
		this.title.width = this.title.textWidth + 4;
		this.title.y = r.y - 9;

		this.stats.y = this.field.y + 11;
		this.stats.graphics.clear();
		const a = [fr.data.vit, fr.data.cal, fr.data.sta, ];
		const color = [ 0xFFCCCC, 0xFFFFCC, 0xCCCCFF ];

		const ma = 3;

		let max = 0;
		const size = 2;
		for (const n of a) max = int(Math.max(n, max));

		for (let i = 0; i < 3; i++) {
			const val = a[i];
			const y = i * (size+1);
			this.stats.graphics.lineStyle(size, color[i] ,1);
			this.stats.graphics.moveTo(ma,y);
			this.stats.graphics.lineTo(ma + val, y);
		}

		switch(side) {
			case 0:

				this.field.x = r.x + r.width;
				this.stats.x = r.x + r.width;
				this.stats.scaleX = 1;
				this.title.x = r.x-2;
			break;

			case 1:
				this.field.x = 1 + r.x - this.field.width;
				this.stats.x = 1 + r.x;
				this.stats.scaleX = -1;
				this.title.x = r.width+r.x+4-this.title.width;
				break;
		}
	}

	kill() {
		super.kill();
		if(this.box.parent!=null)this.box.parent.removeChild(this.box);
		if(this.grid.parent!=null)this.grid.parent.removeChild(this.grid);
	}
}
