import { Lib, MovieClip, Shape } from '../flash/index.js';
import { Obj, fields } from '../common/compat.js';

export class DepthManager extends Obj {
	static {
		fields(this, {
			root: null,
			plans: null,
			baseChildren: 0,
		});
	}

	construct(r) {
		this.root = r;
		this.baseChildren = this.root.numChildren;
		this.plans = [];
	}

	getPlan( n ) {
		let pmc = this.plans[n];
		if( pmc != null )
			return pmc;
		pmc = new Shape();
		pmc.visible = false;
		pmc.name = "Plan#"+n;
		this.root.addChildAt(pmc,this.getBottom(n));
		this.plans[n] = pmc;
		return pmc;
	}

	getBottom( plan ) {
		let n = plan;
		while( --n >= 0 ) {
			const mc = this.plans[n];
			if( mc != null )
				return this.root.getChildIndex(mc)+1;
		}
		return this.baseChildren;
	}

	getMCPlan( mc ) {
		const idx = this.root.getChildIndex(mc);
		for (let p = 0, pMax = this.plans.length; p < pMax; p++) {
			const mc = this.plans[p];
			if( mc != null && this.root.getChildIndex(mc) > idx )
				return p;
		}
		return 0;
	}

	attach( inst, plan ) {
		const mc = Lib.attach(inst);
		this.root.addChildAt(mc,this.root.getChildIndex(this.getPlan(plan)));
		return mc;
	}

	empty( plan ) {
		const mc = new MovieClip();
		this.root.addChildAt(mc,this.root.getChildIndex(this.getPlan(plan)));
		return mc;
	}

	add( _mc, plan ) {
		const mc = (_mc);
		if( mc.parent != null ) mc.parent.removeChild(mc);
		this.root.addChildAt(mc,this.root.getChildIndex(this.getPlan(plan)));
		return _mc;
	}

	over( mc ) {
		const plan = this.getMCPlan(mc);
		this.root.addChildAt(mc,this.root.getChildIndex(this.getPlan(plan))-1);
	}

	under( mc ) {
		const plan = this.getMCPlan(mc);
		this.root.addChildAt(mc,this.getBottom(plan));
	}

	clear( plan ) {
		const pmc = this.getPlan(plan);
		const pos = this.getBottom(plan);
		let count = this.root.getChildIndex(pmc) - pos;
		while( count > 0 ) {
			this.root.removeChildAt(pos);
			count--;
		}
	}

	destroy( ) {
		while( this.root.numChildren > this.baseChildren ) {
			const mc = this.root.getChildAt(this.baseChildren);
			mc.parent.removeChild(mc);
		}
		this.plans = [];
	}
}
