// Réglages modifiables dans l'administration : gardés en base, tenus en mémoire (un seul processus par base)
import { Data } from '../../src/js/common/Data.js';
import { db } from '../core/db.mjs';
import { HttpError } from '../core/errors.mjs';

// nom : [valeur de départ, minimum, maximum], ou un texte, ou oui/non
const DEFAULTS = {
	bonus: [200, 0, 100000], start: [300, 0, 100000],
	card: [Data.CARD_COST, 1, 100000], pack: [Data.BOOSTER_COST, 1, 100000], ticket: [Data.TICKET_COST, 1, 100000],
	uncommon: [30, 0, 100], rare: [10, 0, 100],
	open: [Data.DRAFT_TIME_OPEN, 0, 23], close: [Data.DRAFT_TIME_CLOSE, 1, 24], signup: [Data.DRAFT_COST, 0, 100000], places: [Data.DRAFT_PLAYER_MAX, 2, Data.DRAFT_PLAYER_MAX],
	choice: [Data.DRAFT_TIME_PICK / 1000, 1, 60], minutes: [60, 5, 720],
	prize1: [Data.DRAFT_PRIZES[0], 0, 100000], prize2: [Data.DRAFT_PRIZES[1], 0, 100000], prize3: [Data.DRAFT_PRIZES[2], 0, 100000],
	wait: [10, 0, 3600],
	announce: '', closed: false, reason: '',
};
export const NAMES = {
	bonus: 'bonus quotidien', start: 'jetons de départ', card: 'prix d\'une carte', pack: 'prix du lot', ticket: 'prix du ticket', uncommon: 'chance d\'une carte normale', rare: 'chance d\'une carte rare',
	open: 'ouverture du tournoi', close: 'fermeture du tournoi', signup: 'inscription au tournoi', places: 'joueurs par tournoi', choice: 'temps de choix du tournoi', minutes: 'durée du tournoi',
	prize1: 'prix du 1er', prize2: 'prix du 2e', prize3: 'prix du 3e', wait: 'attente entre deux messages', announce: 'annonce', closed: 'site fermé', reason: 'message de fermeture',
};
const defaults = () => Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
export const settings = defaults();

export async function loadSettings() {
	Object.assign(settings, defaults());
	for (const { key, value } of await db.all('SELECT key, value FROM settings')) if (Object.hasOwn(DEFAULTS, key)) settings[key] = JSON.parse(value);
}

// Vérifie tout avant d'écrire ; rend les réglages qui changent vraiment
export async function saveSettings(q, d) {
	const changed = {};
	for (const [k, v] of Object.entries(d)) {
		if (!Object.hasOwn(DEFAULTS, k)) throw new HttpError('Réglage inconnu.');
		const rule = DEFAULTS[k];
		if (Array.isArray(rule)) {
			if (!Number.isInteger(v) || v < rule[1] || v > rule[2]) throw new HttpError(`Nombre attendu pour « ${NAMES[k]} » : de ${rule[1]} à ${rule[2]}.`);
			changed[k] = v;
		} else if (rule === false) changed[k] = v === true;
		else changed[k] = String(v ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, ' ').trim().slice(0, 300);
		if (changed[k] === settings[k]) delete changed[k];
	}
	const after = { ...settings, ...changed };
	if (after.open >= after.close) throw new HttpError('Le tournoi doit ouvrir avant de fermer.');
	if (after.uncommon + after.rare > 100) throw new HttpError('Les chances des cartes normales et rares dépassent 100 %.');
	for (const [k, v] of Object.entries(changed)) await q.exec('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2', k, JSON.stringify(v));
	return changed;
}
