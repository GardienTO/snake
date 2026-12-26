import { fields, int } from '../../common/compat.js';
import { Sleep } from './Sleep.js';
import { MtFx } from './Fx.js';

export class MtPart extends MtFx {
	static {
		fields(this, {
			fitPix: false,
			x: NaN,
			y: NaN,
			vx: NaN,
			vy: NaN,
			vr: NaN,
			sfr: null,
			weight: NaN,
			frict: NaN,
			rfr: NaN,
			scale: NaN,
			alpha: NaN,
			timer: 0,
			fadeLimit: 0,
			fadeType: 0,
			fadeInData: null,
			ground: null,
			onBounceGround: null,
			root: null,
		});
	}

	construct(mc, pManager) {
		super.construct(pManager);
		this.root = mc;
		this.fitPix = false;
		this.x = this.root.x;
		this.y = this.root.y;
		this.vx = 0;
		this.vy = 0;
		this.weight = 0;
		this.vr = 0;
		this.sfr = null;
		this.rfr = 1;
		this.frict = 1;
		this.rfr = 1;
		this.scale = 1;
		this.alpha = 1;
		this.timer = -1;
		this.fadeLimit = 10;
		this.fadeType = 0;
	}

	setScale(sc) {
		this.scale = sc;
		this.root.scaleX = sc;
		this.root.scaleY = sc;
	}

	update() {
		this.vy += this.weight;
		this.vx *= this.frict;
		this.vy *= this.frict;
		this.x += this.vx;
		this.y += this.vy;
		this.vr *= this.rfr;
		this.root.rotation += this.vr;
		if( this.sfr != null ) {
			this.scale *= this.sfr;
			this.setScale(this.scale);
		}
		if( this.ground != null ) {
			if( this.y > this.ground.y ) {
				this.y = this.ground.y;
				this.vx *= this.ground.frx;
				this.vy *= -this.ground.fry;
				if( this.onBounceGround != null ) this.onBounceGround();
			}
		}
		if( this.fadeInData != null ) {
			this.fadeInData.timer++;
			const c = this.fadeInData.timer / this.fadeInData.limit;
			switch(this.fadeType) {
				case 0: break;
				case 1: this.root.alpha = c * this.alpha; break;
				case 2: this.root.scaleX = this.root.scaleY = c * this.scale; break;
				case 3: this.root.scaleX = c * this.scale; break;
				case 4: this.root.scaleY = c * this.scale; break;
			}
			if( c == 1 ) this.fadeInData = null;
		}
		this.timer--;
		if( this.timer < this.fadeLimit && this.timer >= 0) {
			const c = this.timer / this.fadeLimit;
			switch(this.fadeType) {
				case 0: break;
				case 1: this.root.alpha = c * this.alpha; break;
				case 2: this.root.scaleX = this.root.scaleY = c * this.scale; break;
				case 3: this.root.scaleX = c * this.scale; break;
				case 4: this.root.scaleY = c * this.scale; break;
			}
		}
		if( this.timer == 0 ) this.kill();
		this.updatePos();
	}

	setPos(nx, ny) {
		this.x = nx;
		this.y = ny;
		this.updatePos();
	}

	updatePos() {
		this.root.x = this.x;
		this.root.y = this.y;
		if( this.fitPix ) {
			this.root.x = int(this.root.x);
			this.root.y = int(this.root.y);
		}
	}

	setGround(y,frx,fry,timer) {
		this.ground = { y:y, frx:frx, fry:fry };
		if ( timer != null ) {
			const me = this;
			this.onBounceGround = () => { me.timer = timer; };
		}
	}

	sleep(count, autoplay = false) {
		const sleep = new Sleep(this, count);
		this.root.visible = false;
		const me = this;
		let f = () => { me.root.visible = true; };
		if( autoplay ) {
			const mc = this.root;
			mc.stop();
			f = () => { me.root.visible = true; mc.play(); };
		}
		sleep.onFinish = f;
	}

	kill() {
		if( this.root.parent != null ) this.root.parent.removeChild(this.root);
		super.kill();
	}
}
