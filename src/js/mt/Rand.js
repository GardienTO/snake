// Générateur pseudo-aléatoire de Motion Twin : même graine, même partie
export class Rand {
	constructor(seed) {
		this.seed = Math.abs(seed) + 131;
	}
	clone() {
		const r = new Rand(0);
		r.seed = this.seed;
		return r;
	}
	int() {
		this.seed = this.seed * 16807 % 2147483647;
		return this.seed & 0x3FFFFFFF;
	}
	random(n) {
		return this.int() % n || 0;
	}
	rand() {
		return this.int() % 10007 / 10007;
	}
	sign() {
		return this.random(2) * 2 - 1;
	}
	range(min, max, signe = false) {
		return (min + this.rand() * (max - min)) * (signe ? this.sign() : 1);
	}
	// Décale la suite des tirages ; 0 n'y change rien
	mix(n) {
		this.seed = (this.seed + n * 1299721) % 2147483647 || 1;
	}
	initSeed(n, k = 5) {
		for (let i = 0; i < k; i++) {
			n ^= n << 7 & 0x2b5b2500;
			n ^= n << 15 & 0x1b8b0000;
			n ^= n >>> 16;
			n &= 0x3FFFFFFF;
			let h = 5381;
			h = (h << 5) + h + (n & 0xFF) | 0;
			h = (h << 5) + h + (n >> 8 & 0xFF) | 0;
			h = (h << 5) + h + (n >> 16 & 0xFF) | 0;
			h = (h << 5) + h + (n >> 24) | 0;
			n = h & 0x3FFFFFFF;
		}
		this.seed = (n & 0x1FFFFFFF) + 131;
	}
}
