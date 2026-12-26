import { Cards } from './cards.js';

export const CardType = Object.fromEntries(Cards.map((c, i) => [c.id, i]));
