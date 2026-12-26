// Le jour du jeu change à minuit dans le fuseau du site
import { TIMEZONE } from '../config.mjs';

const f = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

export const clock = { now: () => Date.now() };

function parts(ms = clock.now()) {
	const p = {};
	for (const { type, value } of f.formatToParts(ms)) p[type] = value;
	return p;
}
export function day(ms) {
	const p = parts(ms);
	return `${p.year}-${p.month}-${p.day}`;
}
export function addDays(j, n) {
	const d = new Date(j + 'T12:00:00Z');
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
}
// Instant (ms) d'une heure ronde d'un jour, changements d'heure compris
export function instant(j, hour) {
	const aim = Date.parse(`${j}T00:00:00Z`) + hour * 3600000;
	let t = aim;
	for (let i = 0; i < 2; i++) {
		const p = parts(t);
		t += aim - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
	}
	return t;
}
export const dateFr = d => new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(d));
export const dateTimeFr = d => new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, dateStyle: 'short', timeStyle: 'short' }).format(new Date(d));
