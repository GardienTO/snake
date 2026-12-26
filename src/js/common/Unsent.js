// Parties finies que le serveur n'a pas encore reçues : gardées dans ce navigateur, renvoyées à la prochaine page ouverte
const MAX = 5;
const key = player => 'snake:unsent:' + player;

export const Unsent = {
	list(player) {
		try {
			const l = JSON.parse(localStorage.getItem(key(player)));
			return Array.isArray(l) ? l : [];
		} catch {
			return [];
		}
	},
	// Rend faux si le navigateur refuse de garder la partie
	write(player, l) {
		try {
			localStorage.setItem(key(player), JSON.stringify(l));
			return true;
		} catch {
			return false;
		}
	},
	keep(player, game) {
		return this.write(player, [...this.list(player).filter(g => g._id !== game._id), game].slice(-MAX));
	},
	drop(player, id) {
		const l = this.list(player), rest = l.filter(g => g._id !== id);
		if (rest.length < l.length) this.write(player, rest);
	},
};
