// Limites de débit : un compteur par joueur (ou par adresse sans compte), remis à zéro chaque minute
import { HttpError } from './errors.mjs';

const RULES = [
	[/^\/auth\//, 60],
	[/^\/(arene|tournoi)\/start$/, 30],
	[/^\/(arene|tournoi)\/live$/, 30],
	[/^\/(arene|tournoi)\/end$/, 30],
	[/^\/ws$/, 60],
	[/^\/api\/avatar$/, 10],
	[/^\/api\/twinoid$/, 5],
	[/./, 300],
];
const GUEST_MAX = 120, ADDRESS_MAX = 3000;
let counts = new Map();
setInterval(() => counts = new Map(), 60000).unref();

function count(key, max) {
	const n = (counts.get(key) || 0) + 1;
	counts.set(key, n);
	if (n > max) throw new HttpError('Trop de demandes : patientez une minute.', 429);
}
// En IPv6, un seul abonné dispose de tout un réseau /64
export function network(ip) {
	if (!ip?.includes(':') || ip.includes('.')) return ip;
	const [start, end] = ip.split('::').map(x => x.split(':'));
	return [...start, ...Array(Math.max(0, 8 - start.length - (end?.length ?? 0))).fill('0'), ...end ?? []].slice(0, 4).join(':');
}

export function limit(req) {
	const [rule, max] = RULES.find(([r]) => r.test(req.path));
	if (req.player) count(`${req.player.id} ${rule}`, max);
	else count(`${network(req.ip)} ${rule}`, Math.min(max, GUEST_MAX));
}
// Toutes les demandes d'une adresse, avant même de lire la base
export const limitAddress = req => count(network(req.ip), ADDRESS_MAX);
