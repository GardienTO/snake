import { Bitmap, BitmapData, BlendMode, Matrix, Sprite, blurAlpha } from '../../flash/index.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { Vanish } from '../../mt/fx/Vanish.js';
import { CardFx } from './CardFx.js';
import { fields } from '../../common/compat.js';

export class Fog extends CardFx {
	static {
		fields(this, {
			ray: 0,
			board: null,
			bmp: null,
			display: null,
			dirty: false,
			light: null,
		});
	}

	construct(ca) {
		super.construct(ca);
		this.board = new Sprite();
		Stage.me.dm.add(this.board,Stage.DP_FX);

		this.display = new BitmapData(Stage.me.width, Stage.me.height, true, 0xFFFFFFFF);
		this.bmp = new BitmapData(Stage.me.width, Stage.me.height, true, 0x00FFFFFF);
		this.board.addChild(new Bitmap(this.display));

		this.ray = 32;
		this.ray += Game.me.numCard(CardType.HORN)*20;

		this.light = new Sprite();
		this.light.graphics.beginFill(0xFF0000);
		this.light.graphics.drawCircle(0, 0, this.ray);
	}

	update() {
		super.update();

		const m = new Matrix();
		m.translate(this.sn.x, this.sn.y);
		this.bmp.draw( this.light, m, null, BlendMode.ERASE );
		this.display.draw( this.light, m, null, BlendMode.ERASE );

		if ( Game.me.gtimer % 2 == 0 ) {
			// Tout est blanc : seule l'opacité compte, et elle remonte de 2
			const p = this.bmp.px32;
			for (let i = 0; i < p.length; i++) if( p[i] >>> 24 < 255 ) p[i] = Math.min(255, (p[i] >>> 24) + 2) * 0x01010101;
			this.dirty = true;
		}
		if( this.dirty && Game.me.willDraw ) this.majDisplay();
	}

	majDisplay() {
		const { width, height } = this.bmp;
		const blur = blurAlpha(this.bmp, 16, 16);
		const p = this.display.px32;
		for (let y = 0, i = 0; y < height; y++) {
			for (let x = 0; x < width; x++, i++) p[i] = (x % 4 + y % 4) * 32 > blur[i] - 10 ? 0 : 0xFFFFFFFF;
		}
		this.dirty = false;
	}

	kill() {
		super.kill();
		new Vanish(this.board,5,5);
	}
}
