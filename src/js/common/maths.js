// sin, cos, atan2 et pow varient au dernier bit d'un navigateur à l'autre.
// Le serveur rejoue les parties : il lui faut exactement les mêmes nombres (algorithmes de fdlibm).

const PIO2_1 = 1.57079632673412561417e+00, PIO2_1T = 6.07710050650619224932e-11;
const INVPIO2 = 6.36619772367581382433e-01;

function kcos(x, y) {
	const z = x * x;
	const r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05
		+ z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11)))));
	const hz = 0.5 * z, w = 1 - hz;
	return w + (((1 - w) - hz) + (z * r - x * y));
}
function ksin(x, y) {
	const z = x * x, v = z * x;
	const r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06
		+ z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10)));
	return x - ((z * (0.5 * y - v * r) - y) - v * -1.66666666666666324348e-01);
}
function trigo(x, q) {
	if (!Number.isFinite(x)) return NaN;
	const n = Math.round(x * INVPIO2);
	const r = x - n * PIO2_1, w = n * PIO2_1T;
	const a = r - w, b = (r - a) - w;
	switch ((((n + q) % 4) + 4) % 4) {
		case 0: return ksin(a, b);
		case 1: return kcos(a, b);
		case 2: return -ksin(a, b);
		default: return -kcos(a, b);
	}
}

const AH = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
const AL = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
	9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
	4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];

function atan(v) {
	let x = Math.abs(v), id = -1;
	if (x >= 2 ** 66) return v > 0 ? AH[3] : -AH[3];
	if (x >= 0.4375) {
		if (x < 0.6875) { id = 0; x = (2 * x - 1) / (2 + x); }
		else if (x < 1.1875) { id = 1; x = (x - 1) / (x + 1); }
		else if (x < 2.4375) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); }
		else { id = 3; x = -1 / x; }
	}
	const z = x * x, w = z * z;
	const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
	const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
	const r = id < 0 ? x - x * (s1 + s2) : AH[id] - ((x * (s1 + s2) - AL[id]) - x);
	return v < 0 ? -r : r;
}

const LN2_HI = 6.93147180369123816490e-01, LN2_LO = 1.90821492927058770002e-10;
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer);

function log(x) {
	let k = 0;
	if (x < 2 ** -1022) { x *= 2 ** 54; k = -54; }
	F64[0] = x;
	k += (U32[1] >>> 20) - 1023;
	U32[1] = U32[1] & 0xFFFFF | 0x3FF00000;
	let m = F64[0];
	if (m > Math.SQRT2) { m /= 2; k++; }
	const f = m - 1, s = f / (2 + f), z = s * s, w = z * z;
	const t1 = w * (3.999999999940941908e-01 + w * (2.222219843214978396e-01 + w * 1.531383769920937332e-01));
	const t2 = z * (6.666666666666735130e-01 + w * (2.857142874366239149e-01 + w * (1.818357216161805012e-01 + w * 1.479819860511658591e-01)));
	const hfsq = 0.5 * f * f;
	return k * LN2_HI - ((hfsq - (s * (hfsq + t1 + t2) + k * LN2_LO)) - f);
}
function exp(x) {
	if (x > 709.78) return Infinity;
	if (x < -745.13) return 0;
	const k = Math.round(x * 1.44269504088896338700e+00);
	const hi = x - k * LN2_HI, lo = k * LN2_LO, r = hi - lo, t = r * r;
	const c = r - t * (1.66666666666666019037e-01 + t * (-2.77777777770155933842e-03 + t * (6.61375632143793436117e-05
		+ t * (-1.65339022054652515390e-06 + t * 4.13813679705723846039e-08))));
	const y = 1 - ((lo - (r * c) / (2 - c)) - hi);
	const a = Math.trunc(k / 2);
	return y * deux(a) * deux(k - a);
}
function deux(k) {
	U32[0] = 0;
	U32[1] = (k + 1023) << 20;
	return F64[0];
}

export const Maths = {
	sin: x => trigo(x, 0),
	cos: x => trigo(x, 1),
	atan2(y, x) {
		if (x !== x || y !== y) return NaN;
		if (y === 0) return x < 0 || Object.is(x, -0) ? (Object.is(y, -0) ? -Math.PI : Math.PI) : y;
		if (x === 0) return y > 0 ? AH[3] : -AH[3];
		const z = atan(Math.abs(y / x));
		if (x > 0) return y > 0 ? z : -z;
		const r = Math.PI - (z - 1.2246467991473531772e-16);
		return y > 0 ? r : -r;
	},
	pow(x, n) {
		const e = Math.abs(n);
		if (e * 2 === Math.floor(e * 2) && e <= 1024) {
			let r = 1;
			for (let i = Math.floor(e); i > 0; i--) r *= x;
			if (e % 1) r *= Math.sqrt(x);
			return n < 0 ? 1 / r : r;
		}
		if (!(x > 0) || !Number.isFinite(x) || !Number.isFinite(n)) return Math.pow(x, n);
		return exp(n * log(x));
	},
};
