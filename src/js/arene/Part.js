import { Element, PixSprite } from '../pix/index.js';
import { Obj, fields, random, remove } from '../common/compat.js';
import { Game } from './Game.js';
import { Stage } from './Stage.js';
import { Col, Num } from '../mt/Lib.js';
import { Snk } from '../common/Snk.js';
import { Sprite } from '../flash/index.js';

export class Part extends Obj
{
	static {
		fields(this, {
			initId: 0,
			stageOut: false,
			weightSleep: false,
			x: NaN,
			y: NaN,
			z: NaN,
			vx: NaN,
			vy: NaN,
			vz: NaN,
			frict: NaN,
			frictBounceXY: NaN,
			frictBounceZ: NaN,
			ray: NaN,
			weight: NaN,
			timer: null,
			sleep: null,
			fadeType: 0,
			fadeLimit: 0,
			shade: null,
			sprite: null,
			onGroundBounce: null,
			backPool: null,
			link: null,
		});
	}

	static POOL = [];
	static INIT_ID = 0;

	construct() {
		this.link = this;
		this.sprite = new PixSprite();
		remove(PixSprite.all, this.sprite);
		this.backPool = Part.POOL;
		this.init();
	}
	init() {
		this.initId = Part.INIT_ID++;

		this.x = 0;
		this.y = 0;
		this.z = 0;
		this.vx = 0;
		this.vy = 0;
		this.vz = 0;
		this.weight = 0;
		this.frict = 1;
		this.ray = 0;
		this.stageOut = false;
		this.frictBounceXY = 0.5;
		this.frictBounceZ = 0.75;
		this.fadeType = 0;
		this.fadeLimit = 10;
		this.weightSleep = false;

		this.shade = null;
		this.onGroundBounce = null;
		this.timer = null;
		this.sleep = null;

		this.sprite.clear();
		PixSprite.all.push(this.sprite);

		Game.me.parts.push(this);
	}
	static get() {
		if( Part.POOL.length == 0 ) return new Part();
		const p = Part.POOL.pop();
		p.init();
		return p;
	}

	update() {
		if ( this.sleep != null ) {
			if ( this.sleep-- <= 0 ){
				this.sleep = null;
				this.sprite.visible = true;
				if( this.shade != null ) this.shade.visible = true;
				if( this.sprite.anim != null && this.sprite.anim.playSpeed == 0 ) this.sprite.anim.play();
			}
			return;
		}

		this.x += this.vx;
		this.y += this.vy;

		this.vx *= this.frict;
		this.vy *= this.frict;

		if ( !this.weightSleep ) {
			this.z += this.vz;

			this.vz *= this.frict;
			if ( this.z > -this.ray ) {
				this.groundBounce();
				this.z = -this.ray;
				this.vz *= -this.frictBounceZ;
				this.vx *= this.frictBounceXY;
				this.vy *= this.frictBounceXY;
				if ( Math.abs(this.vz) < this.weight * 3 ) {
					this.vz = 0;
					this.weightSleep = true;
				}
			}else {
				this.vz += this.weight;
			}
		}

		this.checkBorderBounce();

		this.updatePos();
		if ( this.timer != null ) {
			this.timer --;
			if ( this.timer <= this.fadeLimit ) {
				const c = this.timer / this.fadeLimit;
				switch(this.fadeType) {
					case 0: break;
					case 1:
						this.sprite.alpha = c;
						break;
					case 2:
						this.sprite.scaleX = this.sprite.scaleY = c;
						break;
				}
			}
			if( this.timer < 0 ) this.timeUp();
		}
	}

	updatePos() {
		this.sprite.x = this.x;
		this.sprite.y = this.y + this.z;
		this.sprite.pxx();
		if ( this.shade != null) {
			const cz = 0.25;
			this.shade.x = this.x+2 - this.z*cz;
			this.shade.y = this.y+2 - this.z*cz;
			if ( this.stageOut ) {
				this.shade.x -= Stage.me.root.x;
				this.shade.y -= Stage.me.root.y;
			}
		}
	}
	timeUp() {
		this.kill();
	}

	checkBorderBounce() {
		if ( this.x < this.ray || this.x > Stage.me.width - this.ray ) {
			this.vx *= -this.frictBounceZ;
			this.x = Num.mm( this.ray, this.x, Stage.me.width - this.ray);
		}
		if ( this.y < this.ray || this.y > Stage.me.height - this.ray ) {
			this.vy *= -this.frictBounceZ;
			this.y = Num.mm( this.ray, this.y, Stage.me.height - this.ray);
		}
	}
	launch( a, speed, nvz ) {
		this.vx = Snk.cos(a) * speed;
		this.vy = Snk.sin(a) * speed;
		this.vz = nvz;
		this.weightSleep = false;
	}

	groundBounce() {
		if( this.onGroundBounce!=null ) this.onGroundBounce();
	}

	dropShade(bmpShape = true) {
		if ( bmpShape ) {
			const sh = new Element();
			sh.drawFrame( this.sprite.currentFrame );
			Col.setPercentColor(sh, 1, 0);
			this.shade = sh;
		}else {
			this.shade = new Sprite();
			this.shade.graphics.beginFill(0);
			this.shade.graphics.drawCircle(0, 0, this.ray);
		}
		Stage.me.shadeLayer.addChild(this.shade);
	}
	setPos(nx, ny, nz) {
		this.x = nx;
		this.y = ny;
		if ( nz != null ) this.z = nz;
		this.updatePos();
	}
	setSleep(n) {
		this.sleep = n;
		this.sprite.visible = false;
		if( this.shade != null ) this.shade.visible = false;
	}

	randMirror() {
		const sc = 1;
		this.sprite.scaleX = (random(2) * 2 - 1) * sc;
		this.sprite.scaleY = (random(2) * 2 - 1) * sc;
	}

	blink(n) {
		let c = 0.0;
		if ( Game.me.gtimer % (n * 2) < n ) c = 1;
		Col.setPercentColor(this.sprite, c, 0xFFFFFF);
	}

	kill() {
		remove(Game.me.parts, this);
		if( this.shade!= null && this.shade.parent != null ) this.shade.parent.removeChild(this.shade);
		this.sprite.kill();
		this.backPool.push(this);
	}
}
