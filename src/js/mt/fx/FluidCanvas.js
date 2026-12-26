import { fields, int } from '../../common/compat.js';
import { MtFx } from './Fx.js';

export class FluidCanvas extends MtFx{
	static {
		fields(this, {
			warp_x: false,
			warp_y: false,
			colors: false,
			width: NaN,
			height: NaN,
			res: NaN,
			visc: NaN,
			iter: 0,
			xmax: 0,
			ymax: 0,
			xmax2: 0,
			ymax2: 0,
			cmax: 0,
			icmax: NaN,
			u: null,
			v: null,
			r: null,
			g: null,
			b: null,
			uOld: null,
			vOld: null,
			rOld: null,
			gOld: null,
			bOld: null,
			curlAbs: null,
			curlOrig: null,
			dt: NaN,
			avgDensity: NaN,
			avgSpeed: NaN,
			uniformity: NaN,
			fadeSpeed: NaN,
			colorDiffusion: NaN,
			grid: null,
			cells: null,
		});
	}

	static DIR = [[1, 0], [1, 1], [0, 1], [ -1, 1], [ -1, 0], [ -1, -1], [0, -1], [1, -1]];
	static AT = 0.25;

	construct(ww, hh, resolution = 10.0 ) {
		this.width = ww;
		this.height = hh;
		this.res = resolution;
		super.construct();

		this.fadeSpeed = 0.3;
		this.visc = 0.0001;

		this.dt = 1;
		this.iter = 10;
		this.warp_x = false;
		this.warp_y = false;

		this.xmax = Math.ceil(ww / resolution);
		this.ymax = Math.ceil(hh / resolution);
		this.xmax2 = this.xmax + 2;
		this.ymax2 = this.ymax + 2;

		this.u = [];
		this.v = [];
		this.uOld = [];
		this.vOld = [];

		this.curlAbs = [];
		this.curlOrig = [];

		this.cmax = this.xmax2 * this.ymax2;
		this.icmax = 1 / this.cmax;

		for (let i = 0, iMax = this.cmax; i < iMax; i++) {
			this.u[i] = this.v[i] = this.uOld[i] = this.vOld[i] = 0.0;
			this.curlAbs[i] = this.curlOrig[i] = 0;
		}
	}

	update() {
		this.addSourceUV();

		this.calcVorticity(this.uOld, this.vOld);

		this.swapUV();
		this.diffuseUV(this.visc);
		this.project(this.u, this.v, this.uOld, this.vOld);

		this.swapUV();
        this.advect(1, this.u, this.uOld, this.uOld, this.vOld);
        this.advect(2, this.v, this.vOld, this.uOld, this.vOld);
		this.project(this.u, this.v, this.uOld, this.vOld);

		if( this.colors ) {
			this.addSourceRGB();
			this.swapRGB();

			if( this.colorDiffusion != 0 && this.dt != 0 ) {
				this.diffuseRGB(this.colorDiffusion);
				this.swapRGB();
			}

			this.advectRGB(this.u, this.v);

			this.fadeRGB();
		}
	}

	addSourceUV() {
		for (let i = 0, iMax = this.cmax; i < iMax; i++) {
			this.u[i] += this.uOld[i]*this.dt;
			this.v[i] += this.vOld[i]*this.dt;
		}
	}

	swapUV() {
		let tmp = this.u;
		this.u = this.uOld;
		this.uOld = tmp;

		tmp = this.v;
		this.v = this.vOld;
		this.vOld = tmp;
	}

	diffuseUV(diff) {
		const a = this.dt * diff * this.xmax * this.ymax;
		this.linearSolverUV(a, 1.0 + 4 * a);
	}

	linearSolverUV(a, c) {
			let index = 0;
			c = 1 / c;

			for (let k = 0, kMax = this.iter; k < kMax; k++) {
				index = this.getIndex(1, 1);
				for (let j = 0, jMax = this.ymax; j < jMax; j++) {
					for (let i = 0, iMax = this.xmax; i < iMax; i++) {
						this.u[index] = ( ( this.u[index-1] + this.u[index+1] + this.u[index - this.xmax2] + this.u[index + this.xmax2] ) * a + this.uOld[index] ) * c;
						this.v[index] = ( ( this.v[index - 1] + this.v[index + 1] + this.v[index - this.xmax2] + this.v[index + this.xmax2] ) * a + this.vOld[index] ) * c;
						index++;
					}
					index += 2;
				}
				this.setBoundary( 1, this.u );
				this.setBoundary( 2, this.v );
			}
	}

	setBoundary(bound, x ) {
		const step = this.getIndex(0, 1) - this.getIndex(0, 0);

		let dst1 = this.getIndex(0, 1);
		let src1 = this.getIndex(1, 1);
		let dst2 = this.getIndex(this.xmax+1, 1 );
		let src2 = this.getIndex(this.xmax, 1);

		if( this.warp_x ) {
			src1 ^= src2;
			src2 ^= src1;
			src1 ^= src2;
		}
		if( bound == 1 && !this.warp_x ) {
			for (let i = 0, iMax = this.ymax; i < iMax; i++) {
				x[dst1] = -x[src1]; dst1 += step; src1 += step;
				x[dst2] = -x[src2]; dst2 += step; src2 += step;
			}
		}else {
			for (let i = 0, iMax = this.ymax; i < iMax; i++){
				x[dst1] = x[src1]; dst1 += step; src1 += step;
				x[dst2] = x[src2]; dst2 += step; src2 += step;
			}
		}

		dst1 = this.getIndex(1, 0);
		src1 = this.getIndex(1, 1);
		dst2 = this.getIndex(1, this.ymax+1);
		src2 = this.getIndex(1, this.ymax);

		if( this.warp_y ) {
			src1 ^= src2;
			src2 ^= src1;
			src1 ^= src2;
		}
		if( bound == 2 && !this.warp_y ) {
			for (let i = 0, iMax = this.xmax; i < iMax; i++){
				x[dst1++] = -x[src1++];
				x[dst2++] = -x[src2++];
			}
		} else {
			for (let i = 0, iMax = this.xmax; i < iMax; i++){
				x[dst1++] = x[src1++];
				x[dst2++] = x[src2++];
			}
		}

		x[this.getIndex(0,0)] = 0.5 * (x[this.getIndex(1, 0 )] + x[this.getIndex( 0, 1)]);
		x[this.getIndex(0,this.ymax+1)] = 0.5 * (x[this.getIndex(1, this.ymax+1)] + x[this.getIndex( 0, this.ymax)]);
		x[this.getIndex(this.xmax+1, 0)] = 0.5 * (x[this.getIndex(this.xmax, 0 )] + x[this.getIndex(this.xmax+1, 1)]);
		x[this.getIndex(this.xmax+1, this.ymax+1)] = 0.5 * (x[this.getIndex(this.xmax, this.ymax+1)] + x[this.getIndex(this.xmax+1, this.ymax)]);
	}

	project(x, y, p, div) {
		let index = 0;
		const h = -0.5 / this.xmax;

		index = this.getIndex(1, 1);
		for (let j = 0, jMax = this.ymax; j < jMax; j++){
			for (let i = 0, iMax = this.xmax; i < iMax; i++) {
				div[index] = h * ( x[index+1] - x[index-1] + y[index+this.xmax2] - y[index-this.xmax2] );
				p[index] = 0;
				index++;
			}
			index+=2;
		}

		this.setBoundary(0, div);
		this.setBoundary(0, p);

		this.linearSolver(0, p, div, 1, 4);

		const fx = 0.5 * this.xmax;
		const fy = 0.5 * this.ymax;
		index = this.getIndex(1, 1);
		for (let j = 0, jMax = this.ymax; j < jMax; j++) {
			for (let i = 0, iMax = this.xmax; i < iMax; i++) {
				x[index] -= fx * (p[index+1] - p[index-1]);
				y[index] -= fy * (p[index + this.xmax2] - p[index - this.xmax2]);
				index++;
			}
			index += 2;
		}

		this.setBoundary(1, x);
		this.setBoundary(2, y);
	}

	linearSolver(b, x, x0, a, c) {
		let index = 0;

		if( a == 1 && c == 4 ) {
			for (let k = 0, kMax = this.iter; k < kMax; k++) {
				index = this.getIndex(1,1);
				for (let j = 0, jMax = this.ymax; j < jMax; j++){
					for (let i = 0, iMax = this.xmax; i < iMax; i++) {
						x[index] = ( x[index - 1] + x[index + 1] + x[index - this.xmax2] + x[index + this.xmax2] + x0[index] ) * .25;
						index++;
					}
					index += 2;
				}
				this.setBoundary( b, x );
			}
		}
		else
		{
			c = 1 / c;
			for (let k = 0, kMax = this.iter; k < kMax; k++) {
				index = this.getIndex(1, 1);
				for (let j = 0, jMax = this.ymax; j < jMax; j++){
					for (let i = 0, iMax = this.xmax; i < iMax; i++) {
						x[index] = ( ( x[index - 1] + x[index + 1] + x[index - this.xmax2] + x[index + this.xmax2] ) * a + x0[index] ) * c;
						index ++;
					}
					index += 2;
				}
				this.setBoundary( b, x );
			}
		}
	}

	advect( b, _d, d0, du, dv) {
		let i0 = 0;
		let j0 = 0;
		let i1 = 0;
		let j1 = 0;
		let index = 0;

		let x = 0.0;
		let y = 0.0;
		let s0 = 0.0;
		let t0 = 0.0;
		let s1 = 0.0;
		let t1 = 0.0;

		const dt0x = this.dt * this.xmax;
		const dt0y = this.dt * this.ymax;

		index = this.getIndex(1, 1);
		for (let j = 0, jMax = this.ymax; j < jMax; j++) {
			for (let i = 0, iMax = this.xmax; i < iMax; i++) {
				x = (i+1) - dt0x * du[index];
				y = (j+1) - dt0y * dv[index];

				if (x > this.xmax + 0.5) x = this.xmax + 0.5;
				if (x < 0.5) x = 0.5;

				i0 = int(x);
				i1 = i0 + 1;

				if (y > this.ymax + 0.5) y = this.ymax + 0.5;
				if (y < 0.5) y = 0.5;

				j0 = int(y);
				j1 = j0 + 1;

				s1 = x - i0;
				s0 = 1 - s1;
				t1 = y - j0;
				t0 = 1 - t1;

				_d[index] = s0 * (t0 * d0[this.getIndex(i0, j0)] + t1 * d0[this.getIndex(i0, j1)]) + s1 * (t0 * d0[this.getIndex(i1, j0)] + t1 * d0[this.getIndex(i1, j1)]);
				index++;
			}
			index += 2;
		}
		this.setBoundary(b, _d);
	}

	calcVorticity(_x,_y) {
		let dw_dx = 0.0;
		let dw_dy = 0.0;
		let length = 0.0;
		let index = 0;
		let vv = 0.0;

		index = this.getIndex(1, 1);
		for (let j = 0, jMax = this.ymax; j < jMax; j++){
			for (let i = 0, iMax = this.xmax; i < iMax; i++) {
				dw_dy = this.u[int(index + this.xmax2)] - this.u[int(index - this.xmax2)];
				dw_dx = this.v[int(index + 1)] - this.v[int(index - 1)];
				vv = (dw_dy - dw_dx) * .5;
				this.curlOrig[ index ] = vv;
				this.curlAbs[ index ] = vv < 0 ? -vv : vv;
				index++;
			}
			index+=2;
		}

		for (let j = 0, jMax = this.ymax-2; j < jMax; j++){
			for (let i = 0, iMax = this.xmax - 2; i < iMax; i++) {
				index = this.getIndex(i + 2, j + 2);

				dw_dx = this.curlAbs[int(index + 1)] - this.curlAbs[int(index - 1)];
				dw_dy = this.curlAbs[int(index + this.xmax2)] - this.curlAbs[int(index - this.xmax2)];

				length = Math.sqrt(dw_dx * dw_dx + dw_dy * dw_dy) + 0.000001;

				length = 2 / length;
				dw_dx *= length;
				dw_dy *= length;

				vv = this.curlOrig[ index ];

				_x[ index ] = dw_dy * -vv;
				_y[ index ] = dw_dx * vv;
			}
		}
	}

	addSourceRGB() {
		for (let i = 0, iMax = this.cmax; i < iMax; i++) {
			this.r[i] += this.dt * this.rOld[i];
			this.g[i] += this.dt * this.gOld[i];
			this.b[i] += this.dt * this.bOld[i];
		}
	}

	swapRGB() {
		let tmp = this.r;
		this.r = this.rOld;
		this.rOld = tmp;

		tmp = this.g;
		this.g = this.gOld;
		this.gOld = tmp;

		tmp = this.b;
		this.b = this.bOld;
		this.bOld = tmp;
	}

	diffuseRGB(diff) {
		const a = this.dt * diff * this.xmax * this.ymax;
		this.linearSolverRGB(a, 1.0 + 4 * a);
	}

	linearSolverRGB(a, c) {
			let index = 0;
			c = 1 / c;

			for (let k = 0, kMax = this.iter; k < kMax; k++) {
				for (let j = 0, jMax = this.ymax; j < jMax; j++) {
					for (let i = 0, iMax = this.xmax; i < iMax; i++) {
						index = this.getIndex(i+1, j+1);
						this.r[index] = ( ( this.r[index-1] + this.r[index+1] + this.r[index - this.xmax2] + this.r[index + this.xmax2] ) * a + this.rOld[index] ) * c;
						this.g[index] = ( ( this.g[index-1] + this.g[index+1] + this.g[index - this.xmax2] + this.g[index + this.xmax2] ) * a + this.gOld[index] ) * c;
						this.b[index] = ( ( this.b[index-1] + this.b[index+1] + this.b[index - this.xmax2] + this.b[index + this.xmax2] ) * a + this.bOld[index] ) * c;
					}
				}
				this.setBoundary( 1, this.u );
				this.setBoundary( 2, this.v );
			}
	}

	advectRGB(du, dv) {
		let i0 = 0;
		let j0 = 0;
		let index = 0;

		let x = 0.0;
		let y = 0.0;
		let s0 = 0.0;
		let t0 = 0.0;
		let s1 = 0.0;
		let t1 = 0.0;

		const dt0x = this.dt * this.xmax;
		const dt0y = this.dt * this.ymax;

		for (let j = 0, jMax = this.ymax; j < jMax; j++) {
			for (let i = 0, iMax = this.xmax; i < iMax; i++) {
				index = this.getIndex(i + 1, j + 1);

				x = (i+1) - dt0x * du[index];
				y = (j+1) - dt0y * dv[index];

				if (x > this.xmax + 0.5) x = this.xmax + 0.5;
				if (x < 0.5) x = 0.5;

				i0 = int(x);

				if (y > this.ymax + 0.5) y = this.ymax + 0.5;
				if (y < 0.5) y = 0.5;

				j0 = int(y);

				s1 = x - i0;
				s0 = 1 - s1;
				t1 = y - j0;
				t0 = 1 - t1;

				i0 = this.getIndex(i0, j0);
				j0 = i0 + this.xmax2;

				this.r[index] = s0 * ( t0 * this.rOld[i0] + t1 * this.rOld[j0] ) + s1 * ( t0 * this.rOld[int(i0+1)] + t1 * this.rOld[int(j0+1)] );
				this.g[index] = s0 * ( t0 * this.gOld[i0] + t1 * this.gOld[j0] ) + s1 * ( t0 * this.gOld[int(i0+1)] + t1 * this.gOld[int(j0+1)] );
				this.b[index] = s0 * ( t0 * this.bOld[i0] + t1 * this.bOld[j0] ) + s1 * ( t0 * this.bOld[int(i0+1)] + t1 * this.bOld[int(j0+1)] );
			}
		}
		this.setBoundaryRGB();
	}

	setBoundaryRGB() {
		if( !this.warp_x && !this.warp_y ) return;

		let dst1 = 0;
		let dst2 = 0;
		let src1 = 0;
		let src2 = 0;
		const step = this.getIndex(0, 1) - this.getIndex(0, 0);

		if ( this.warp_x ) {
			dst1 = this.getIndex(0, 1);
			src1 = this.getIndex(1, 1);
			dst2 = this.getIndex(this.xmax+1, 1 );
			src2 = this.getIndex(this.xmax, 1);

			src1 ^= src2;
			src2 ^= src1;
			src1 ^= src2;

			for (let i = 0, iMax = this.ymax; i < iMax; i++) {
				this.r[dst1] = this.r[src1]; this.g[dst1] = this.g[src1]; this.b[dst1] = this.b[src1]; dst1 += step; src1 += step;
				this.r[dst2] = this.r[src2]; this.g[dst2] = this.g[src2]; this.b[dst2] = this.b[src2]; dst2 += step; src2 += step;
			}
		}

		if ( this.warp_y ) {
			dst1 = this.getIndex(1, 0);
			src1 = this.getIndex(1, 1);
			dst2 = this.getIndex(1, this.ymax+1);
			src2 = this.getIndex(1, this.ymax);

			src1 ^= src2;
			src2 ^= src1;
			src1 ^= src2;

			for (let i = 0, iMax = this.xmax; i < iMax; i++){
				this.r[dst1] = this.r[src1]; this.g[dst1] = this.g[src1]; this.b[dst1] = this.b[src1]; ++dst1; ++src1;
				this.r[dst2] = this.r[src2]; this.g[dst2] = this.g[src2]; this.b[dst2] = this.b[src2]; ++dst2; ++src2;
			}
		}
	}

    fadeRGB() {
		const holdAmount = 1 - this.fadeSpeed;

		this.avgDensity = 0;
		this.avgSpeed = 0;

		let totalDeviations = 0.0;
		let currentDeviation;
		let density;

		let tmp_r;
		let tmp_g;
		let tmp_b;

		let i = this.cmax;
		while ( --i > -1 ) {
				this.uOld[i] = this.vOld[i] = 0;
				this.rOld[i] = 0;
				this.gOld[i] = this.bOld[i] = 0;

				this.avgSpeed += this.u[i] * this.u[i] + this.v[i] * this.v[i];

				tmp_r = Math.min(1.0, this.r[i]);
				tmp_g = Math.min(1.0, this.g[i]);
				tmp_b = Math.min(1.0, this.b[i]);

				density = Math.max(tmp_r, Math.max(tmp_g, tmp_b));
				this.avgDensity += density;

				currentDeviation = density - this.avgDensity;
				totalDeviations += currentDeviation * currentDeviation;

				this.r[i] = tmp_r * holdAmount;
				this.g[i] = tmp_g * holdAmount;
				this.b[i] = tmp_b * holdAmount;
		}

		this.avgDensity *= this.icmax;
		this.avgSpeed *= this.icmax;
		this.uniformity = 1.0 / (1 + totalDeviations * this.icmax);
	}

	getIndex(x, y) {
		return x + y * this.xmax2;
	}

	addForce(x, y, vx, vy) {
		const index = this.getIndex( int(x/this.res)+1, int(y/this.res)+1 );
		if( index < 0 || index >= this.cmax ) return;
        this.uOld[index] += vx;
        this.vOld[index] += vy;
	}

	getForce(x, y) {
		const index = this.getIndex( int(x / this.res)+1, int(y / this.res)+1 );
		if( index < 0 || index >= this.cmax ) return null;
		return {
			x : this.u[index],
			y : this.v[index],
		};
	}
}
