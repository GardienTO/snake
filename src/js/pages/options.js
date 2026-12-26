// Réglages du joueur, gardés dans ce navigateur avec ceux du jeu (SharedObject « snake »)
const KEY = 'so:snake';

export function readOptions() {
	try {
		return JSON.parse(localStorage.getItem(KEY)) || {};
	} catch {
		return {};
	}
}
export function saveOptions(extra) {
	const o = { ...readOptions(), ...extra };
	for (const k in o) if (o[k] === undefined) delete o[k];
	try {
		localStorage.setItem(KEY, JSON.stringify(o));
		return true;
	} catch {
		return false;
	}
}
