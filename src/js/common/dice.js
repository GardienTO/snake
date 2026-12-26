// Jeux de rôle du forum : code à écrire, image et nom. Le serveur tire à l'envoi, et {d6} devient {d6=4}
export const DICE = [
	['d4', 'dice4', 'Dé à 4 faces'], ['d6', 'dice6', 'Dé à 6 faces'], ['d8', 'dice8', 'Dé à 8 faces'], ['d10', 'dice10', 'Dé à 10 faces'],
	['d12', 'dice12', 'Dé à 12 faces'], ['d20', 'dice20', 'Dé à 20 faces'], ['d100', 'dice100', 'Dé à 100 faces'],
	['lettre', 'lta', 'Lettre au hasard'], ['consonne', 'ltc', 'Consonne au hasard'], ['voyelle', 'ltv', 'Voyelle au hasard'],
	['pfc', 'rps', 'Pierre, papier, ciseaux'], ['pf', 'coin', 'Pile ou face'], ['carte', 'card', 'Carte au hasard'],
];
const NAMES = DICE.map(j => j[0]).join('|');
export const CODE = new RegExp(`\\{(${NAMES})\\}`, 'gi');
export const ROLL_RE = new RegExp(`\\{(${NAMES})=([^{}\\n]{1,20})\\}`, 'g');
export const hasRoll = text => text.search(ROLL_RE) >= 0;
