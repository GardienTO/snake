import { Maths } from '../../common/maths.js';
import { Obj, fields } from '../../common/compat.js';
import { onReset } from '../../flash/system.js';

export class MtFx extends Obj {
	static {
		fields(this, {
			manager: null,
			dead: false,
			coef: NaN,
			onFinish: null,
			poolBack: null,
			curve: null,
		});
	}
	static DEFAULT_MANAGER = null;

	construct(pManager) {
		if ( pManager == null && MtFx.DEFAULT_MANAGER == null ) throw new Error("no default manager!");
		if ( pManager == null ) pManager = MtFx.DEFAULT_MANAGER;

		this.manager = pManager;
		this.manager.add(this);
		this.curve = (n) => { return n ; } ;
		this.coef = 0;
		this.dead = false;
	}

	update() { }

	kill() {
		if( this.dead ) {
			return;
		}
		this.dead = true;
		if( this.onFinish != null ) this.onFinish();
		if( this.poolBack != null ) this.poolBack();
		this.manager.remove(this);
	}

	curveIn(pow) {
		this.curve = (c) => { return Maths.pow(c, pow); };
	}

	curveInOut() {
		this.curve = (c) => { return 0.5 - Maths.cos(c * 3.14 ) * 0.5; };
	}

	reverse() {
		const old = this.curve;
		this.curve = (n) => 1 - old(n);
	}
}

onReset(() => MtFx.DEFAULT_MANAGER = null);
