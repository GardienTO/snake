// Anti-triche : examen de l'enregistrement avant de rejouer la partie, puis indices laissés aux administrateurs.
// Le score, lui, est toujours recalculé par l'arbitre : ce que dit le navigateur ne sert qu'aux indices.
import { CardType } from '../../src/js/common/CardType.js';
import { Data } from '../../src/js/common/Data.js';
import { ControlType } from '../../src/js/common/Protocol.js';
import { Recording } from '../../src/js/common/recording.js';

const NO_KEY = new Set([CardType.RESSORT, CardType.GLOTTIS, CardType.BELT]);
const playable = t => Data.CARDS[t].time != null && !NO_KEY.has(t);
const FIRST_FRAME = 10;         // le jeu n'accepte pas de carte pendant les 10 premières images
const MS = Data.MS_PER_FRAME;

// Une image de jeu : une direction (0 à 2), une accélération au plus (3), puis des cartes toutes différentes (4 et plus).
// Rend { reason } si le jeu n'a pas pu écrire ces commandes
export function inspect(rec, hand) {
	let c;
	try {
		c = Recording.bytes(rec);
	} catch {
		return { reason: 'enregistrement illisible' };
	}
	let frames = 0, turns = 0, brief = 0, run = 0, dir = 0, accel = false, cards = 0;
	for (const o of c) {
		if (o < 3) {
			frames++;
			accel = false;
			cards = 0;
			if (o === dir) run++;
			else {
				if (dir) {
					turns++;
					if (run === 1) brief++;
				}
				dir = o;
				run = 1;
			}
		} else if (!frames) return { reason: 'commandes impossibles' };
		else if (o === 3) {
			if (accel || cards) return { reason: 'commandes impossibles' };
			accel = true;
		} else {
			const k = o - 4;
			if (k >= hand.length || cards & 1 << k || frames <= FIRST_FRAME || !playable(hand[k])) return { reason: 'carte jouée impossible' };
			cards |= 1 << k;
		}
	}
	return frames ? { commands: c, frames, turns, brief } : { reason: 'enregistrement vide' };
}

export const tooFast = (frames, elapsed) => frames * MS > elapsed * 1.05 + 2000;

const GAP = 2400;               // une minute de jeu sans nouvelles
const LATE = 15000;             // retard possible d'un envoi
const WAIT = 120000;            // avant les premières commandes
// Rythme de la partie, d'après l'heure d'arrivée des commandes
function pace({ start, marks }, frames) {
	const l = [], slow = [];
	let last = { frames: 0, at: start }, gap = 0, late = 0, catchUp = 0;
	for (const m of marks) {
		const lag = m.at - start - m.frames * MS;
		if (last.at === start) {
			if (lag > WAIT) l.push('longue attente avant de jouer');
		} else slow.push((m.at - last.at) / ((m.frames - last.frames) * MS));
		catchUp = Math.max(catchUp, late - lag);
		late = Math.max(late, lag);
		gap = Math.max(gap, m.frames - last.frames);
		last = m;
	}
	if (Math.max(gap, frames - last.frames) > GAP) l.push('partie mal suivie en direct');
	if (catchUp > LATE) l.push('commandes rattrapées plus vite que le temps réel');
	if (slow.length >= 6 && slow.filter(x => x > 1.3).length > slow.length / 3) l.push('jeu au ralenti ou pauses répétées');
	return l;
}

// Indices de triche : rien n'est refusé, la partie est seulement signalée. live : suivi en direct, absent après un redémarrage
export function clues({ frames, turns, brief }, control, live) {
	const l = live ? pace(live, frames) : [];
	// Au clavier, personne ne tient une touche 25 ms à presque chaque virage
	if (control === ControlType.CT_STANDARD && turns >= 40 && brief > turns / 2) l.push('virages trop courts pour une main humaine');
	return l.join(', ') || null;
}
