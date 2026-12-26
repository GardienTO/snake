import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { Element, PixPart } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { DropShadowFilter } from '../../flash/index.js';
import { Col } from '../../mt/Lib.js';
import { Reduce } from './Reduce.js';
import { Part } from '../Part.js';
import { Snk } from '../../common/Snk.js';
import { fields, random, remove } from '../../common/compat.js';
import { ShockWave } from '../../mt/fx/ShockWave.js';
import { CardFx } from './CardFx.js';

export class Rune extends CardFx {
	static {
		fields(this, {
			count: 0,
			step: 0,
			type: 0,
			runes: null,
			rune: null,
		});
	}

	static COLORS = [0xec5e60,0x4d7afd,0xe34d02,0x9B00F4];
	static LIST = [];

	construct(ca, type) {
		super.construct(ca);
		this.type = type;
		this.count = 10;
		this.step = 0;
		this.init();
		Rune.LIST.push(this);
	}

	update() {
		super.update();
		switch(this.step) {
			case 0:
				if( Game.me.have(CardType.PICK_AXE) ) this.count--;
				if( this.count-- <= 0 ) this.light();
				break;

			case 1: {
				const dx = this.sn.x - this.rune.x;
				const dy = this.sn.y - this.rune.y;
				if( Math.sqrt(dx * dx + dy * dy) < 20 ) this.grab();
				break;
			}
		}
	}

	init() {
		const pos = this.getFreePos();
		let dd = Math.sqrt(2);
		dd = 1;
		this.runes = [];
		for (let i = 0; i < 3; i++){
			const rune = new Element();
			this.runes.push(rune);
			rune.drawFrame(Gfx.fx.get(this.type,"runes"));
			rune.x = pos.x;
			rune.y = pos.y;

			switch(i) {
				case 0:
					Stage.me.ground.addChild(rune);
					rune.visible = false;
					break;
				case 1:
					Stage.me.relief.addChild(rune);
					rune.filters = [new DropShadowFilter(dd, 225, 0, 1, 0, 0, 1, 0, false, true, true)];
					break;
				case 2:
					Stage.me.relief.addChild(rune);
					rune.filters = [new DropShadowFilter(dd, 45, 0xFFFFFF, 1, 0, 0, 1, 0, false, true, true)];
					break;
			}
		}
		this.rune = this.runes[0];
		this.render();
	}

	getFreePos() {
		while(true){
			const p = Stage.me.getRandomPos(12);
			let ok = true;
			for (const o of Rune.LIST) {
				const dx = o.rune.x - p.x;
				const dy = o.rune.y - p.y;
				if( Math.sqrt(dx * dx + dy * dy) < 20 ) {
					ok = false;
					break;
				}
			}
			if( ok ) return p;
		}
	}

	light() {
		this.rune.visible = true;
		this.step++;
		this.render();

		const p = new PixPart();
		p.setPos( this.rune.x, this.rune.y);
		p.timer = 10;
		p.fadeType = 1;
		p.drawFrame(Gfx.fx.get(this.type, "runes"));
		Stage.me.dm.add(p, Stage.DP_RELIEF);
		Col.setPercentColor(p, 1, 0xFFFFFF);
	}

	grab() {
		this.rune.visible = false;
		this.render();
		this.step = 0;

		switch(this.type) {
			case 0:
				Game.me.incFrutipower(3);
				this.count = Game.me.seed.random(800) + 800;
				break;
			case 1:
				new Reduce(20, 2);
				this.count = Game.me.seed.random(300) + 300;
				break;

			case 2: {
				let sc = 500;
				sc += Game.me.numCard(CardType.SCISSOR) * 100;
				if( Game.me.have(CardType.BIG_SCISSOR) ) sc *= 2;
				Game.me.incScore(sc, this.rune.x, this.rune.y);
				this.count = Game.me.seed.random(100) + 100;
				break;
				}

			case 3: {
				const a = Game.me.fruits.slice();
				for (const f of a) f.evolve( (Game.me.have(CardType.PIN)?12:3) +Game.me.seed.random(2) );
				this.count = Game.me.seed.random(100) + 100;
				break;
				}
		}

		const max = 32;
		const cr = 2;
		for (let i = 0, iMax = max; i < iMax; i++) {
			const speed = Math.random() * 3;
			const an = i * 6.28 / max;
			const p = Part.get();
			p.sprite.drawFrame(Gfx.fx.get("cross"));
			Stage.me.dm.add(p.sprite, Stage.DP_UNDER_FX);
			p.vx = Snk.cos(an)*speed;
			p.vy = Snk.sin(an)*speed;
			p.vz = -Math.random() * 3;
			p.setPos( this.rune.x + p.vx * cr, this.rune.y + p.vy * cr );
			p.frict = 0.92;
			p.sleep = random(6);
			p.sprite.visible = false;
			p.timer = 10 + random(20);

			p.weight = (0.5 + Math.random()) * 0.25;
			p.ray = 1;
			p.dropShade(false);

			Col.setColor(p.sprite, Col.shuffle(Rune.COLORS[this.type], 40));
		}
		for (let i = 0; i < 2; i++) {
			const onde = new ShockWave(20+i*10, 40+i*40,0.1+i*0.1);
			onde.setPos( this.rune.x, this.rune.y);
			Stage.me.dm.add(onde.root, Stage.DP_UNDER_FX);
		}
	}

	render() {
		Stage.me.renderBg( this.runes[0].getBounds(Stage.me.bg) );
	}

	kill() {
		remove(Rune.LIST, this);
		while( this.runes.length > 0 ) this.runes.pop().kill();
		super.kill();
	}
}
