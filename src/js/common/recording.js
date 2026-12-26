import { unzlibSync, zlibSync } from 'fflate';

// Partie enregistrée : un octet par commande, compressé en zlib puis en base64
// 0, 1, 2 : tout droit, gauche, droite (une image de jeu) ; 3 : accélération ; 4 et plus : carte jouée
const MAX_COMMANDS = 2000000;

export const Recording = {
	bytes(text) {
		const zip = Uint8Array.from(atob(text), c => c.charCodeAt(0));
		return unzlibSync(zip, { out: new Uint8Array(Math.min(MAX_COMMANDS, zip.length * 1100)) });
	},
	read(text) {
		return Array.from(this.bytes(text));
	},
	write(commands) {
		const zip = zlibSync(Uint8Array.from(commands), { level: 9 });
		let s = '';
		for (const o of zip) s += String.fromCharCode(o);
		return btoa(s);
	},
};
