import { $, card, create, load } from './common.js';
import { fruitImage } from './text.js';
import { CardType } from '../common/CardType.js';
import { Data } from '../common/Data.js';
import { DFruit } from '../common/DFruit.js';

// Numéro de l'image dans la planche du jeu, nom, effet (d'après les règles de Bonus.js)
const BONUS = [
	[0, 'Dynamite', 'fait sauter un bout de la queue, de plus en plus long à chaque fois.'], [1, 'Ciseaux', 'coupent 10 % de la queue.'],
	[2, 'Coffre', 'libère 8 fruits.'], [3, 'Flûte', 'aligne des fruits devant le serpent.'],
	[4, 'Guitare', 'aligne des fruits dans 4 directions.'], [5, 'Trompette', 'envoie 4 rangées de fruits en éventail.'],
	[6, 'Bouée', 'entoure l\'endroit de fruits identiques.'], [7, 'Pilule', 'donne 3000 points, mais accélère le serpent pendant 2 secondes.'],
	[8, 'Molécule', 'remplit un peu la frutibarre.'], [9, 'Grosse molécule', 'remplit beaucoup la frutibarre.'],
	[10, 'Bâton', 'fait tomber un fruit géant qui vaut 10 fois plus.'], [11, 'Allumettes', 'brûlent la queue petit à petit.'],
	[12, 'Sac de graines', 'sème 16 graines qui deviennent des fruits.'], [13, 'Cloche', 'change une partie de la queue en fruits verts.'],
	[14, 'Bouclier', 'protège d\'un choc. On peut en garder 3.'], [15, 'T-shirt', 'vide la frutibarre pour raccourcir la queue.'],
	[16, 'Amulettes', 'font apparaître 10 fruits rouges, verts ou bleus.', 17, 18], [19, 'Carte verte', 'active ou désactive une de vos cartes.'],
];
const drawing = n => {
	const e = create('i', { className: 'item' });
	e.style.backgroundPosition = `${-32 * (n % 6)}px ${-32 * Math.floor(n / 6)}px`;
	return e;
};
$('#bonus').append(...BONUS.map(([n, name, effect, ...others]) => create('li', {}, ...[n, ...others].map(drawing), ' ', create('div', {}, create('em', { textContent: name }), ' : ' + effect))));

const byRank = DFruit.LIST.map((_, x) => x).sort((a, b) => DFruit.LIST[a].rank - DFruit.LIST[b].rank);
$('#stall').append(...Array.from({ length: 20 }, (_, i) => create('img', { src: fruitImage(byRank[i * 15]), alt: '' })));
$('#examples').append(...['ANKH', 'CROISSANT', 'MAGNET', 'SCISSOR', 'HOURGLASS', 'CLOUD', 'BAT', 'TRAINING'].map(t => card(CardType[t])));
$('#quests').append(...[...Data.QUEST_CARDS, CardType.BOUNTY].map(t => card(t)));

load().then(p => {
	for (const e of document.querySelectorAll('[data-price]')) e.textContent = p.data?.[e.dataset.price] ?? e.textContent;
}).catch(() => { });
