import { FTag } from '../../common/Protocol.js';
import { Filt } from '../../mt/Lib.js';
import { CardFx } from './CardFx.js';

export class Virus extends CardFx {
	static me = null;
	static tag = null;
	static board = null;

	construct(ca) {
		super.construct(ca);
		Virus.me = this;
	}

	update() {
		super.update();
	}

	onFruitVanish(fr) {
		Virus.tag = null;
		for (const t of fr.data.tags) {
			switch(t) {
				case FTag.Red: case FTag.Green: case FTag.Blue: case FTag.Yellow: case FTag.Pink: case FTag.Orange: Virus.tag = t; break;
				default: break;
			}
		}
		this.card.fxUse();

		const n = 80;
		let o = { r:n, g:0, b:0 };
		if( Virus.tag == FTag.Green ) o = { r:0, g:n, b:0 };
		if( Virus.tag == FTag.Blue ) o = { r:0, g:0, b:n };
		if( Virus.tag == FTag.Pink ) o = { r:n, g:0, b:n };
		if( Virus.tag == FTag.Orange ) o = { r:n, g:n>>1, b:0 };
		if( Virus.tag == FTag.Yellow ) o = { r:n, g:n, b:0 };

		this.card.gfx.illus.filters = [];
		Filt.grey( this.card.gfx.illus, Virus.tag == null?0:1, null, o);
	}

	isOk(data) {
		if ( Virus.tag == null ) return true;
		for (const t of data.tags) if ( t == Virus.tag ) return false;
		return true;
	}

	kill() {
		super.kill();
		Virus.me = null;
	}
}
