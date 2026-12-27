// Amis Eternaltwin qui jouent à Snake (SNAKE_ETWIN_FRIENDS) : ils comptent dans le classement « mes amis » de celui qui le
// regarde, sans apparaître sur sa fiche. La liste n'est pas gardée en base.
import { setTimeout as wait } from 'node:timers/promises';
import { ETERNALTWIN } from '../config.mjs';
import { db } from '../core/db.mjs';
import { request } from '../core/eternaltwin.mjs';

const DELAY = 60000, PATIENCE = 1000, MAX = 1000;
const lists = new Map();

async function read(id, l, token) {
	try {
		const { items } = await request('api/v1/friends/in_app', { token });
		l.ids = items.map(f => f.user.id);
	} catch (e) {
		if (![401, 403].includes(e.response)) return console.error('Snake : amis Eternaltwin :', e.message);
		// Permission retirée ou expirée : à redonner à la prochaine connexion
		l.ids = [];
		lists.delete(id);
		await db.exec('UPDATE sessions SET data = data - \'friends\' WHERE data->>\'friends\' = $1', token);
	}
}

// Ids Eternaltwin des amis. Eternaltwin lent ou en panne : la dernière liste connue
export async function etwinFriends({ id, friendsAccess: token }) {
	if (!ETERNALTWIN.friends || !token) return [];
	let l = lists.get(id);
	if (!l) {
		if (lists.size >= MAX) lists.delete(lists.keys().next().value);
		lists.set(id, l = { ids: [], at: 0, work: null });
	}
	if (!l.work && Date.now() - l.at >= DELAY) l.work = read(id, l, token).catch(e => console.error('Snake :', e.message)).finally(() => Object.assign(l, { at: Date.now(), work: null }));
	if (l.work) await Promise.race([l.work, wait(PATIENCE, null, { ref: false })]);
	return l.ids;
}
