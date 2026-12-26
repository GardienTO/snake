// Récompenses de Snake sur Muxxu (relevées sur Twinpedia). Chacune compte pour un nombre de parts :
// les 12 titres et les 301 images de fruits font 372 parts, soit 1 000 points
import { DFruit } from './DFruit.js';

const POKARAN = DFruit.LIST.findIndex(f => f.rank === 0);

// Titre, condition, parts, palier écrit sous l'icône, puis où en est le joueur : [fait, à atteindre]. Même ordre que les icônes de recompenses.png
export const TITLES = [
	['Serpentin', '20 000 points en une partie', 5, '20 000', j => [j.record, 20000]],
	['HippoGlouton', '100 000 points en une partie', 10, '100 000', j => [j.record, 100000]],
	['Constrictor', '300 000 points en une partie', 10, '300 000', j => [j.record, 300000]],
	['Comptable', 'Un score de 30 000 pile', 5, '30 000 pile'],
	['Apprenti fructologue', '100 fruits découverts', 10, '100 fruits', j => [j.fruits.length, 100]],
	['Frutivorace', '300 fruits découverts', 10, '300 fruits', j => [j.fruits.length, 300]],
	['Obnubilé', '1 000 pokarans mangés', 10, '1 000', j => [j.fruits.find(x => x.fruit === POKARAN)?.n ?? 0, 1000]],
	['Cartophile', 'Posséder toutes les cartes', 5, 'Toutes', j => [j.cards.length, j.totalCards]],
	['Gros chanceux', 'Gagner la tombola', 2, '1 fois', j => [j.lotteries, 1]],
	['Bordé de nouilles', 'Gagner 3 tombolas', 1, '3 fois', j => [j.lotteries, 3]],
	['Fortiche', 'Gagner un tournoi', 2, '1 fois', j => [j.tournaments, 1]],
	['Trop balèze', 'Gagner 5 tournois', 1, '5 fois', j => [j.tournaments, 5]],
];
const TOTAL = TITLES.reduce((n, t) => n + t[2], DFruit.MAX);
export const points = parts => parts * 1000 / TOTAL;
export const total = (titles, images) => Math.floor(points(TITLES.reduce((n, [name, , parts]) => n + (titles.includes(name) ? parts : 0), images)));
