import { MtFx } from './Fx.js';
import { Obj, fields, remove } from '../../common/compat.js';

export class Manager extends Obj {
	static {
		fields(this, {
			fxs: null,
		});
	}

	construct() {
		this.fxs = [];
		if( MtFx.DEFAULT_MANAGER == null ) MtFx.DEFAULT_MANAGER = this;
	}

	update() {
		const a = this.fxs.slice();
		for (const fx of a) {
			fx.update();
		}
	}

	add(fx) {
		if( fx.manager != null )
			fx.manager.remove(fx);
		fx.manager = this;
		this.fxs.push(fx);
	}

	remove(fx) {
		remove(this.fxs, fx);
		fx.manager = null;
	}

	clean() {
		while( this.fxs.length > 0 )
			this.fxs[0].kill();
	}

	over(fx) {
		this.remove(fx);
		this.add(fx);
	}

	under(fx) {
		this.remove(fx);
		this.fxs.unshift(fx);
	}

	destroy() {
		while( this.fxs.length > 0 )
			this.fxs[0].kill();
		this.fxs = null;
	}
}
