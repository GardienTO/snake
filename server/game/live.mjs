// Suivi en direct : le jeu envoie ses commandes toutes les 10 secondes. Elles ne peuvent plus changer ensuite, et c'est
// l'horloge du serveur qui dit à quel rythme la partie s'est jouée.
import { createHash } from 'node:crypto';
import { Recording } from '../../src/js/common/recording.js';
import { HttpError } from '../core/errors.mjs';
import { clock } from '../core/time.mjs';
import { tooFast } from './anticheat.mjs';

const DAY = 86400000;
const games = new Map();   // id -> { player, start, length, frames, hash, marks: [{ frames, at }], fast }
setInterval(() => {
	for (const [id, g] of games) if (clock.now() - g.start > DAY) games.delete(id);
}, 3600000).unref();

export const follow = (id, player) => games.set(id, { player, start: clock.now(), length: 0, frames: 0, hash: createHash('sha256'), marks: [], fast: false });
export const followed = id => games.get(id);
export const forget = id => games.delete(id);

// _n : nombre de commandes gardées, null si la partie n'est pas suivie
export function receive(player, { _id, _from, _part }) {
	const g = games.get(_id);
	if (g?.player !== player || g.fast) return { _n: null };
	if (!Number.isInteger(_from) || _from < 0 || _from > g.length) return { _n: g.length };
	let part;
	try {
		part = Recording.bytes(_part);
	} catch {
		throw new HttpError('Enregistrement illisible.');
	}
	const fresh = part.subarray(g.length - _from), at = clock.now();
	const frames = g.frames + fresh.reduce((n, o) => n + (o < 3), 0);
	if (tooFast(frames, at - g.start)) {
		g.fast = true;
		return { _n: null };
	}
	if (frames > g.frames) g.marks.push({ frames, at });
	g.hash.update(fresh);
	g.frames = frames;
	g.length += fresh.length;
	return { _n: g.length };
}

export const sameCommands = (g, commands) => commands.length >= g.length
	&& createHash('sha256').update(commands.subarray(0, g.length)).digest('hex') === g.hash.copy().digest('hex');
