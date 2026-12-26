import { Maths } from '../common/maths.js';
import { Bitmap, BitmapData, BlendMode, Point, Sprite } from '../flash/index.js';
import { Game } from './Game.js';
import { DepthManager } from '../mt/DepthManager.js';
import { Col, Num } from '../mt/Lib.js';
import { Element } from '../pix/index.js';
import { Gfx } from './Gfx.js';
import { Obj, bind, fields, int } from '../common/compat.js';
import { Part } from './Part.js';

export class Stage extends Obj
{
	static {
		fields(this, {
			widthMax: 0,
			width: 0,
			height: 0,
			shadeLayer: null,
			bgScreen: null,
			bg: null,
			gore: null,
			relief: null,
			ground: null,
			reliefBmp: null,
			art: null,
			snakeRender: null,
			dm: null,
			root: null,
			mask: null,
			seed: null,
			txMax: 0,
			tyMax: 0,
			grid: null,
			tiles: null,
			mcWalls: null,
		});
	}
	static DIR = [[1, 0], [0, 1], [ -1, 0], [0, -1]];

	static DP_FX = 8;
	static DP_FRUITS = 5;
	static DP_SNAKE = 4;
	static DP_RELIEF = 3;
	static DP_SHADE = 2;
	static DP_UNDER_FX = 1;
	static DP_BG = 0;

	static WALL = 3;
	static me = null;

	construct(w, h) {
		Stage.me = this;
		this.width = w;
		this.height = h;
		this.widthMax = this.width + 60;
		this.root = new Sprite();
		Game.me.dm.add(this.root,Game.DP_STAGE);
		this.dm = new DepthManager(this.root);
		this.seed = Game.me.seed.clone();

		this.initBg();

		this.shadeLayer = new Sprite();
		Col.setPercentColor(this.shadeLayer, 1, 0 );
		this.shadeLayer.blendMode = BlendMode.LAYER;
		this.shadeLayer.alpha = 0.5;

		const mc = new Sprite();
		mc.blendMode = BlendMode.OVERLAY;
		mc.addChild(this.shadeLayer);
		this.dm.add(mc, Stage.DP_SHADE);
	}

	initBg() {
		this.bgScreen = new Bitmap();
		this.bgScreen.bitmapData = new BitmapData(this.width, this.height, false, 0xFF0000 );
		this.dm.add(this.bgScreen, Stage.DP_BG);

		this.bg = new Element();
		const ma = Stage.WALL;
		const color = Gfx.col("green_0");
		this.art = new BitmapData(this.widthMax - ma * 2, this.height - ma * 2, false, color );
		const cont = new Bitmap();
		cont.bitmapData = this.art;
		cont.x = ma;
		cont.y = ma;
		this.bg.addChild(cont);

		this.drawWalls();

		this.ground = new Sprite();
		this.bg.addChild(this.ground);

		this.gore = new Bitmap();
		this.gore.bitmapData = new BitmapData(this.widthMax, this.height, true, 0 );
		this.bg.addChild(this.gore);

		this.genRelief();

		this.drawTiles();

		this.renderBg();
	}
	destroyBg() {
		this.bgScreen.parent.removeChild(this.bgScreen);
		this.bgScreen.bitmapData.dispose();
		this.gore.bitmapData.dispose();
		this.reliefBmp.dispose();
		this.art.dispose();
	}

	renderBg(rect) {
		this.bgScreen.bitmapData.draw(this.bg,null,null,null,rect);
	}
	genRelief() {
		this.relief = new Sprite();
		this.relief.blendMode = BlendMode.OVERLAY;

		const bmp = new Bitmap();
		bmp.bitmapData = new BitmapData(this.widthMax, this.height, false, 0x888888 );

		bmp.alpha = 1;
		bmp.x = Stage.WALL;
		bmp.y = Stage.WALL;
		this.reliefBmp = bmp.bitmapData;

		this.relief.addChild(bmp);
		this.bg.addChild(this.relief);
	}
	drawTiles() {
		this.txMax = int( this.widthMax / 16 );
		this.tyMax = int( this.height / 16 );
		this.grid = [];
		this.tiles = [];

		const density = 2+this.seed.random(8);

		for (let x = 0, xMax = this.txMax; x < xMax; x++) {
			this.grid[x] = [];
			for (let y = 0, yMax = this.tyMax; y < yMax; y++) {
				const o = { x:x, y:y, empty:this.seed.random(density) == 0, id:0, nei:[] };
				this.grid[x][y] = o;
				this.tiles.push(o);
			}
		}

		for (const t of this.tiles) {
			let id = 0;
			for (const d of Stage.DIR) {
				const nx = t.x + d[0];
				const ny = t.y + d[1];
				if(nx >= 0 && nx < this.txMax && ny >= 0 && ny < this.tyMax ) t.nei[id] = this.grid[nx][ny];
				id++;
			}
		}

		this.expandEmpty();
		this.setTilesBorders();

		for (const t of this.tiles) {
			const fid = 32 + t.id + this.seed.random(2) * 16;

			let fr = Gfx.tilesColor.get( fid );
			fr.drawAt( this.art, t.x * 16, t.y * 16 );
			fr = Gfx.tilesGrey.get( fid );
			fr.drawAt( this.reliefBmp, t.x * 16, t.y * 16 );
		}
	}
	expandEmpty() {
		for (const t of this.tiles) {
			if( t.empty ) continue;
			let rnd = 0;
			for (let i = 0; i < 4; i++) if( t.nei[i] != null && t.nei[i].empty ) rnd++;
			rnd = [100, 7, 4, 3, 2][rnd];
			if( this.seed.random(rnd) == 0 ) t.empty = true;
		}
	}

	setTilesBorders() {
		for (const t of this.tiles) {
			if( t.empty ) {
				t.id = 0;
				continue;
			}
			let sum = 0;
			for (let i = 0; i < 4; i++) if( t.nei[i] == null || !t.nei[i].empty ) sum += int(Maths.pow(2, (i+1)%4));
			t.id = sum;
		}
	}

	incSize(winc,hinc) {
		this.width += winc;
		this.height += hinc;
		if ( this.width >= this.widthMax ) this.width = this.widthMax;
		this.bgScreen.bitmapData.dispose();
		this.bgScreen.bitmapData = new BitmapData(this.width, this.height, false, Gfx.col("green_1"));
		this.drawWalls();
		this.renderBg();
	}

	drawWalls() {
		if( this.mcWalls == null ) {
			this.mcWalls = new Sprite();
			this.dm.add(this.mcWalls,Stage.DP_BG);
		}

		const gfx = this.mcWalls.graphics;
		gfx.clear();
		const col = Gfx.col("green_2");
		gfx.beginFill(col);
		for (let i = 0, iMax = Stage.WALL; i < iMax; i++) {
			gfx.beginFill(col);
			gfx.beginFill(Col.brighten(col,-20));
			gfx.drawRect(i, i, this.width - (2 * i), 1);

			gfx.beginFill(Col.brighten(col,25));
			gfx.drawRect(this.width - (i + 1), i, 1, this.height - 2 * i);

			gfx.beginFill(Col.brighten(col,45));
			gfx.drawRect(i, this.height - (i + 1), this.width - 2 * i, 1);

			gfx.beginFill(Col.brighten(col,0));
			gfx.drawRect(i, i, 1, this.height - 2 * i);
		}
	}

	setPos(x, y) {
		this.root.x = x;
		this.root.y = y;
		if( this.mask != null ) {
			this.mask.x = x;
			this.mask.y = y;
		}
	}
	getRandomPos(ma = 0, snakeRay, obsRay ) {
		const x = ma + Game.me.seed.rand() * (this.width - 2 * ma);
		const y = ma + Game.me.seed.rand() * (this.height - 2 * ma);
		if ( snakeRay != null && Game.me.snake!= null && !Game.me.snake.dead ) {
			const dx = Game.me.snake.x - x;
			const dy = Game.me.snake.y - y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			if ( dist < snakeRay ) return this.getRandomPos(ma, snakeRay, obsRay );
		}
		if( obsRay != null) {
			for (const obs of Game.me.obstacles) {
				const dx = obs.x - x;
				const dy = obs.y - y;
				if( Math.sqrt(dx * dx + dy * dy) > obsRay + obs.ray ) continue;
				return this.getRandomPos(ma, snakeRay, obsRay );
			}
		}
		return new Point(x,y);
	}
	getWallPos(c,ma = 0.0) {
		const ww = Stage.me.width-2*ma;
		const hh = Stage.me.height-2*ma;
		const length = ww + ww + hh + hh;
		let dist = c * length;

		if( dist < ww ) return { x:ma+dist, y:ma };
		dist -= ww;
		if( dist < hh ) return { x:ma+ww, y:ma+dist };
		dist -= hh;
		if( dist < ww ) return { x:ma+ww-dist, y:ma+hh };
		dist -= ww;
		if( dist < hh ) return { x:ma, y:ma+hh-dist };

		return null;
	}
	clamp(x, y, ray = 0) {
		return {
			x:Num.mm( ray, x, this.width - ray),
			y:Num.mm( ray, y, this.height - ray),
		};
	}

	getPart(str, dp) {
		if ( dp == null ) dp = Stage.DP_FX;
		const p = Part.get();
		const anim = Gfx.fx.getAnim(str);
		p.sprite.setAnim(anim, false);
		p.sprite.anim.onFinish = bind(p, p.kill);
		this.dm.add(p.sprite, dp);
		return p;
	}
	sendToDepth(mc,d) {
		if ( mc.parent != null ) mc.parent.removeChild(mc);
		this.dm.add(mc, d);
	}

	isIn(x,y,ray) {
		return x >= ray && x < this.width - ray && y >= ray && y < this.height ;
	}

	kill() {
		if(this.root.parent != null) this.root.parent.removeChild(this.root);
		this.destroyBg();
	}
}
