// Administration : un onglet par sujet, et la fiche d'un joueur dans un volet à droite
import '../../css/admin.css';
import { $, card, create, post } from './common.js';
import { num } from './text.js';
import { Texts } from '../common/texts.js';

const zone = $('#admin');
const TABS = { dashboard: ['Tableau de bord', dashboard], players: ['Joueurs', players], games: ['Parties', games], moderation: ['Modération', moderation],
	gifts: ['Cadeaux', gifts], announce: ['Annonce', announce], settings: ['Réglages', settings], log: ['Journal', log] };

async function read(view, args = {}) {
	const r = await fetch(`api/admin/${view}?${new URLSearchParams(Object.entries(args).filter(([, v]) => v !== '' && v != null))}`);
	const j = await r.json().catch(() => null);
	if (!r.ok) throw new Error(j?.error || 'Le serveur ne répond pas.');
	return j;
}
const act = (action, body) => post('api/admin/' + action, body);

const when = d => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : 'jamais';
const dateFr = j => new Date(j + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const plural = (n, word) => `${num(n)} ${word}${n > 1 ? 's' : ''}`;
const block = (title, ...content) => create('section', { className: 'block' }, title && create('h2', { textContent: title }), ...content);
const formRow = (name, ...content) => create('div', { className: 'line' }, create('span', { textContent: name }), ...content);
const field = props => create('input', props);
const choice = (options, value) => {
	const s = create('select', {}, ...options.map(([v, t]) => create('option', { value: v, textContent: t })));
	if (value !== undefined) s.value = value;
	return s;
};
const cardSelect = () => choice(Texts.map((t, i) => [i, t.name]).filter(x => x[1]).sort((a, b) => a[1].localeCompare(b[1], 'fr')));
const table = (titles, rows, empty) => create('div', { className: 'scroll' }, create('table', { className: 'list' },
	create('tr', {}, ...titles.map(t => create('th', { textContent: t }))),
	...rows.length ? rows : [create('tr', {}, create('td', { colSpan: titles.length, className: 'empty', textContent: empty }))]));
const row = (...cells) => create('tr', {}, ...cells.map(c => create('td', {}, c ?? '')));
function button(text, action, errorBox, cls = '') {
	const b = create('button', { type: 'button', textContent: text, className: cls });
	b.onclick = async () => {
		b.disabled = true;
		if (errorBox) errorBox.textContent = '';
		try {
			await action();
		} catch (e) {
			if (errorBox) errorBox.textContent = e.message;
			else alert(e.message);
		}
		b.disabled = false;
	};
	return b;
}
const playerLink = (id, pseudo, after) => {
	const a = create('a', { href: '#', textContent: pseudo });
	a.onclick = e => { e.preventDefault(); openProfile(id, after); };
	return a;
};
const badges = j => [j.online && ['en ligne', 'green'], j.admin && ['admin', 'gold'], j.banned && ['banni', 'red'], j.muted_until && ['muet', 'red']]
	.filter(Boolean).map(([t, c]) => create('b', { className: 'badge ' + c, textContent: t }));
const pagination = (d, goTo) => create('div', { className: 'pages' },
	create('button', { type: 'button', textContent: '« Précédente', disabled: d.page <= 1, onclick: () => goTo(d.page - 1) }),
	create('span', { textContent: `Page ${d.page} sur ${d.pages} (${num(d.total)} au total)` }),
	create('button', { type: 'button', textContent: 'Suivante »', disabled: d.page >= d.pages, onclick: () => goTo(d.page + 1) }));
const segments = (options, state, key, load) => {
	const s = create('div', { className: 'segments' });
	const draw = () => s.replaceChildren(...options.map(([v, t]) => create('button', { type: 'button', textContent: t, className: state[key] === v ? 'current' : '',
		onclick: () => { state[key] = v; state.p = 1; draw(); load().catch(failed); } })));
	draw();
	return s;
};
const failed = e => zone.replaceChildren(create('p', { className: 'error', textContent: e.message }));

// Une barre par jour ; le survol affiche la valeur du jour à côté du titre
function chart(title, series) {
	const L = 400, H = 120, G = 30, B = 18, max = Math.max(4, ...series.map(s => s[1])), step = Math.ceil(max / 4), top = step * 4;
	const lg = (L - G) / series.length, y = v => 6 + (H - B - 6) * (1 - v / top);
	let s = '';
	for (let v = 0; v <= top; v += step) s += `<line class="grid-y" x1="${G}" x2="${L}" y1="${y(v)}" y2="${y(v)}"/><text x="${G - 5}" y="${y(v) + 3}" text-anchor="end">${num(v)}</text>`;
	series.forEach(([j, n], i) => {
		const x = G + i * lg + 1, l = lg - 2, r = Math.min(4, l / 2, y(0) - y(n));
		s += `<g data-i="${i}"><rect class="zone" x="${x - 1}" y="0" width="${lg}" height="${H - B}"/>`
			+ (n ? `<path d="M${x},${y(0)}V${y(n) + r}q0,${-r} ${r},${-r}H${x + l - r}q${r},0 ${r},${r}V${y(0)}Z"/>` : '') + '</g>';
		if (i % 7 === 1) s += `<text x="${x + l / 2}" y="${H - 4}" text-anchor="middle">${j.slice(8)}/${j.slice(5, 7)}</text>`;
	});
	const total = `${num(series.reduce((a, x) => a + x[1], 0))} en 30 jours`;
	const info = create('small', { textContent: total });
	const drawing = create('div', { innerHTML: `<svg viewBox="0 0 ${L} ${H}" role="img" aria-label="${title}">${s}</svg>` });
	drawing.onmousemove = e => {
		const g = e.target.closest('g');
		info.textContent = g ? `${dateFr(series[g.dataset.i][0])} : ${num(series[g.dataset.i][1])}` : total;
	};
	drawing.onmouseleave = () => info.textContent = total;
	return create('section', { className: 'block chart' }, create('h2', {}, title, ' ', info), drawing,
		create('details', {}, create('summary', { textContent: 'Voir les valeurs' }), table(['Jour', 'Nombre'], series.filter(x => x[1]).reverse().map(([j, n]) => row(dateFr(j), num(n))), 'Rien sur 30 jours.')));
}
const size = o => o > 1e9 ? (o / 1e9).toFixed(1).replace('.', ',') + ' Go' : Math.round(o / 1e6) + ' Mo';
const duration = s => s >= 86400 ? `${Math.floor(s / 86400)} j ${Math.floor(s % 86400 / 3600)} h` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`;

async function dashboard() {
	const d = await read('dashboard'), c = d.charts;
	const tile = (name, value, detail) => create('div', { className: 'tile' }, create('span', { textContent: name }), create('strong', { textContent: value }), create('small', { textContent: detail }));
	return [
		create('div', { className: 'tiles' },
			tile('Joueurs', num(d.players), `${num(d.seen7)} venus en 7 jours, ${plural(d.banned, 'banni')}`),
			tile('En ligne', num(d.online), `${num(d.seen1)} venus en 24 h`),
			tile('Parties', num(d.done), `${num(d.done1)} en 24 h, ${plural(d.refused, 'refusée')}`),
			tile('Meilleur score', num(d.record), 'de tous les temps'),
			tile('Jetons', num(d.tokens), 'dans les porte-monnaie'),
			tile('Cartes', num(d.cards), 'dans les collections'),
			tile('Tournois', num(d.tournaments), `terminés, ${num(d.open_tournaments)} en cours`),
			tile('Messages', num(d.messages), `dans ${plural(d.threads, 'sujet')} du forum`)),
		create('div', { className: 'charts' }, chart('Parties', c.games), chart('Joueurs actifs', c.active), chart('Inscriptions', c.signups), chart('Messages du forum', c.messages)),
		block('Serveur', create('p', { textContent: `Node ${d.server.node}, démarré depuis ${duration(d.server.uptime)}, ${size(d.server.memory)} de mémoire, base de ${size(d.base)}.` })),
	];
}

const playersView = { q: '', filter: '', sort: 'seen_at', p: 1 };
async function players() {
	const list = create('div');
	const load = async () => {
		const d = await read('players', playersView);
		list.replaceChildren(table(['Joueur', 'Jetons', 'Parties', 'Record', 'Dernière visite', 'Inscription'], d.players.map(j =>
			row(create('span', {}, playerLink(j.id, j.pseudo, load), ...badges(j)), num(j.tokens), num(j.games), num(j.record), when(j.seen_at), new Date(j.created_at).toLocaleDateString('fr-FR'))), 'Aucun joueur.'),
		pagination(d, p => { playersView.p = p; load().catch(failed); }));
	};
	let wait;
	const q = field({ type: 'search', placeholder: 'Chercher un pseudo', value: playersView.q, maxLength: 20 });
	q.oninput = () => {
		clearTimeout(wait);
		wait = setTimeout(() => { playersView.q = q.value; playersView.p = 1; load().catch(failed); }, 250);
	};
	const sort = choice([['seen_at', 'Dernière visite'], ['created_at', 'Inscription'], ['tokens', 'Jetons'], ['record', 'Record'], ['pseudo', 'Pseudo']], playersView.sort);
	sort.onchange = () => { playersView.sort = sort.value; playersView.p = 1; load().catch(failed); };
	await load();
	return [create('div', { className: 'tools' }, q, create('label', {}, 'Trier par ', sort)),
		segments([['', 'Tous'], ['online', 'En ligne'], ['active', 'Actifs (7 jours)'], ['idle', 'Inactifs (30 jours)'], ['admins', 'Admins'], ['muted', 'Muets'], ['banned', 'Bannis']], playersView, 'filter', load), list];
}

async function openProfile(id, after) {
	const panel = create('div', { className: 'panel' }, 'Chargement…');
	const backdrop = create('div', { className: 'backdrop' }, panel);
	const key = e => { if (e.key === 'Escape') close(); };
	const close = () => { backdrop.remove(); removeEventListener('keydown', key); after?.()?.catch?.(failed); };
	addEventListener('keydown', key);
	backdrop.onclick = e => { if (e.target === backdrop) close(); };
	document.body.append(backdrop);

	const draw = async (notice = '') => {
		const j = await read('player', { id });
		const state = create('p', { className: 'status', textContent: notice });
		const error = create('p', { className: 'error' });
		const perform = async (action, body, sentence) => {
			await act('player', { id, action, ...body });
			await draw(sentence);
		};
		const b = (text, action, cls) => button(text, action, error, cls);
		const ask = (question, f) => async () => { if (confirm(question)) await f(); };
		const tokens = field({ type: 'number', value: 100, min: 1 }), count = field({ type: 'number', value: 1, min: 1, max: 100 }), type = cardSelect();
		const pseudo = field({ value: j.pseudo, maxLength: 20 }), hours = choice([[1, '1 heure'], [24, '1 jour'], [168, '7 jours'], [720, '30 jours'], [8760, '1 an']], 24);
		panel.replaceChildren(
			create('div', { className: 'head' }, create('img', { src: j.avatar, alt: '', width: 56, height: 56 }), create('div', {}, create('h1', {}, j.pseudo, ...badges(j)),
				create('a', { href: 'joueur?id=' + id, textContent: 'Voir sa page' })), b('Fermer', async () => close())),
			state, error,
			create('dl', {}, ...[['Compte', create('a', { href: j.etwin, target: '_blank', rel: 'noopener', textContent: `n° ${id}, profil Eternaltwin` })], ['Inscription', when(j.created_at)], ['Dernière visite', when(j.seen_at)], ['Jetons', num(j.tokens)],
				['Parties', `${num(j.games)} (${plural(j.refused, 'refusée')}), record ${num(j.record)}`], ['Tournois et tombolas', `${j.tournaments} et ${j.lotteries} gagnés`],
				['Forum', plural(j.messages, 'message') + (j.muted_until ? `, muet jusqu'au ${when(j.muted_until)}` : '')]].flatMap(([k, v]) => [create('dt', { textContent: k }), create('dd', {}, v)])),
			create('h2', { textContent: 'Donner ou retirer' }),
			formRow('Jetons', tokens, b('Donner', () => perform('tokens', { n: +tokens.value }, 'Jetons donnés.')), b('Retirer', () => perform('tokens', { n: -tokens.value }, 'Jetons retirés.'), 'light')),
			formRow('Carte', type, count, b('Donner', () => perform('card', { type: +type.value, n: +count.value }, 'Carte donnée.')), b('Retirer', () => perform('card', { type: +type.value, n: -count.value }, 'Carte retirée.'), 'light')),
			create('h2', { textContent: 'Compte' }),
			formRow('Pseudo', pseudo, b('Changer', () => perform('pseudo', { pseudo: pseudo.value }, 'Pseudo changé.'))),
			formRow('Avatar', b('Retirer l\'avatar', () => perform('avatar', {}, 'Avatar retiré.'), 'light')),
			formRow('Rôle', j.admin ? b('Retirer le rôle d\'admin', () => perform('admin', { yes: false }, 'Rôle retiré.'), 'light')
				: b('Nommer admin', ask(`Donner tous les droits d'administration à ${j.pseudo} ?`, () => perform('admin', { yes: true }, 'Ce joueur est administrateur.')), 'light')),
			create('h2', { textContent: 'Sanctions' }),
			formRow('Forum', ...j.muted_until ? [b('Rendre la parole', () => perform('mute', { hours: 0 }, 'Parole rendue.'))] : [hours, b('Retirer la parole', () => perform('mute', { hours: +hours.value }, 'Ce joueur ne peut plus écrire.'), 'danger')]),
			formRow('Accès', j.banned ? b('Lever le bannissement', () => perform('ban', { yes: false }, 'Bannissement levé.'))
				: b('Bannir', ask(`Bannir ${j.pseudo} ? Ce compte sera déconnecté tout de suite.`, () => perform('ban', { yes: true }, 'Ce joueur est banni.')), 'danger')),
			formRow('Compte', b('Supprimer le compte…', async () => {
				const typed = prompt(`Tout sera effacé pour toujours : jetons, cartes, scores, messages et les sujets ouverts par ${j.pseudo}, réponses comprises.\n\nRecopiez le pseudo pour confirmer :`);
				if (typed === null) return;
				await act('player', { id, action: 'delete', pseudo: typed });
				close();
			}, 'danger')),
			create('h2', { textContent: `Cartes (${num(j.cards.reduce((n, c) => n + c.n, 0))})` }),
			create('div', { className: 'grid' }, ...j.cards.map(c => card(c.type, { n: c.n }))),
			create('h2', { textContent: 'Derniers jetons' }),
			table(['Date', 'Jetons', 'Opération'], j.history.map(m => row(when(m.created_at), (m.n > 0 ? '+' : '') + num(m.n), m.label)), 'Rien pour l\'instant.'),
			create('h2', { textContent: 'Interventions des admins' }),
			table(['Date', 'Admin', 'Action'], j.log.map(l => row(when(l.created_at), l.admin, l.action)), 'Aucune.'));
	};
	await draw().catch(e => panel.replaceChildren(create('p', { className: 'error', textContent: e.message }), button('Fermer', async () => close())));
}

const gamesView = { filter: '', p: 1 };
async function games() {
	const list = create('div');
	const load = async () => {
		const d = await read('games', gamesView);
		list.replaceChildren(table(['Date', 'Joueur', 'Score', 'Fruits', 'Main', ''], d.games.map(p => row(when(p.ended_at), playerLink(p.player, p.pseudo, load),
			p.score === null ? create('b', { className: 'badge red', textContent: 'refusée' }) : create('span', {}, num(p.score), p.state === 'refused' && create('b', { className: 'badge red', textContent: 'annulé' }), p.note && p.state === 'done' && create('b', { className: 'badge gold', textContent: 'à vérifier' })),
			p.fruits === null ? '' : num(p.fruits), create('span', {}, p.hand.map(t => Texts[t].name).join(', '), p.note && create('small', { className: 'note', textContent: p.note })),
			p.state === 'done' && create('span', { className: 'actions' }, create('a', { href: 'replay?id=' + p.id, textContent: 'Revoir' }),
				p.note && button('Valider', async () => {
					await act('approve', { id: p.id });
					await load();
				}, null, 'light'),
				p.tournament ? 'tournoi' : button('Annuler', async () => {
					if (!confirm(`Retirer des classements ce score de ${num(p.score)} (${p.pseudo}) ? On ne peut pas revenir en arrière.`)) return;
					await act('score', { id: p.id });
					await load();
				}, null, 'danger')))), 'Aucune partie.'),
		pagination(d, p => { gamesView.p = p; load().catch(failed); }));
	};
	await load();
	return [create('p', { textContent: 'Le serveur rejoue chaque partie. Il refuse celles dont le score ne correspond pas ou qui sont allées trop vite. Il signale à part celles qui semblent douteuses : regardez-les avant de valider ou d\'annuler.' }),
		segments([['', 'Récentes'], ['records', 'Meilleurs scores'], ['check', 'À vérifier'], ['refused', 'Refusées']], gamesView, 'filter', load), list];
}

async function moderation() {
	const replays = create('div');
	const loadReplays = async (page = 1) => {
		const d = await read('comments', { p: page });
		const again = () => loadReplays(d.page);
		replays.replaceChildren(block('Derniers commentaires des replays', table(['Date', 'Joueur', 'Commentaire', ''], d.comments.map(c => row(when(c.created_at), playerLink(c.player, c.pseudo, again),
			create('div', { className: 'forumtext' }, create('a', { href: 'replay?id=' + c.game, textContent: `Partie de ${c.author}, ${num(c.score)} points` }), create('p', { textContent: c.text })),
			button('Effacer', async () => {
				if (!confirm(`Effacer ce commentaire de ${c.pseudo} ?`)) return;
				await act('comment', { id: c.id });
				await again();
			}, null, 'danger'))), 'Aucun commentaire.'), pagination(d, p => loadReplays(p).catch(failed))));
	};
	const content = create('div');
	const load = async (page = 1) => {
		const d = await read('moderation', { p: page });
		const again = () => load(d.page);
		content.replaceChildren(
			block('Joueurs sanctionnés', table(['Joueur', 'Sanction'], d.punished.map(j => row(playerLink(j.id, j.pseudo, again), j.banned ? 'banni' : `muet jusqu'au ${when(j.muted_until)}`)), 'Personne.')),
			block('Derniers messages du forum', table(['Date', 'Joueur', 'Message', ''], d.messages.map(m => row(when(m.created_at), m.player ? playerLink(m.player, m.pseudo, again) : m.pseudo,
				create('div', { className: 'forumtext' }, create('a', { href: 'forum?t=' + m.thread, textContent: m.title }), create('p', { textContent: m.text.length > 400 ? m.text.slice(0, 400) + '…' : m.text })),
				m.linked ? 'sur Eternaltwin' : button('Effacer', async () => {
					if (!confirm(`Effacer ce message de ${m.pseudo} ?`)) return;
					await act('message', { id: m.id });
					await load(d.page);
				}, null, 'danger'))), 'Aucun message.'), pagination(d, p => load(p).catch(failed))));
	};
	await Promise.all([load(), loadReplays()]);
	return [content, replays];
}

async function gifts() {
	const tokens = field({ type: 'number', value: 0, min: 0 }), type = cardSelect(), n = field({ type: 'number', value: 0, min: 0, max: 100 });
	const days = choice([[0, 'à tous les joueurs'], [7, 'aux joueurs venus depuis 7 jours'], [30, 'aux joueurs venus depuis 30 jours'], [90, 'aux joueurs venus depuis 90 jours']]);
	const state = create('p', { className: 'status' }), error = create('p', { className: 'error' });
	return [block('Offrir un cadeau à tout le monde', create('p', { textContent: 'Les joueurs bannis ne reçoivent rien. Pour un seul joueur, passez par sa fiche.' }),
		formRow('Jetons', tokens), formRow('Carte', type, n, 'exemplaire(s)'), formRow('Donner', days),
		button('Offrir…', async () => {
			state.textContent = '';
			const d = { tokens: +tokens.value, type: +type.value, n: +n.value, days: +days.value };
			const { concerned } = await act('gift', d);
			if (!concerned) throw new Error('Aucun joueur concerné.');
			const what = [d.tokens && `${num(d.tokens)} jetons`, d.n && `${d.n} × ${Texts[d.type].name}`].filter(Boolean).join(' et ');
			if (!confirm(`Offrir ${what} à ${plural(concerned, 'joueur')} ?`)) return;
			const r = await act('gift', { ...d, yes: true });
			state.textContent = `C'est fait : ${plural(r.concerned, 'joueur')}.`;
			tokens.value = n.value = 0;
		}, error), state, error)];
}

async function announce() {
	const r = await read('settings');
	const text = field({ value: r.announce, maxLength: 300, className: 'wide' }), reason = field({ value: r.reason, maxLength: 300, className: 'wide', placeholder: 'Snake est fermé pour travaux. Revenez un peu plus tard !' });
	const e1 = create('p', { className: 'error' }), e2 = create('p', { className: 'error' }), notice = create('p', { className: 'status' });
	const publish = async v => {
		await act('settings', { announce: v });
		text.value = v;
		notice.textContent = v ? 'Annonce publiée : elle s\'affiche à la prochaine page ouverte.' : 'Annonce retirée.';
	};
	return [
		block('Annonce', create('p', { textContent: 'Affichée en haut de toutes les pages.' }), text,
			create('div', { className: 'actions' }, button('Publier', () => publish(text.value.trim()), e1), button('Retirer', () => publish(''), e1, 'light')), notice, e1),
		block('Fermer le site', create('p', { textContent: r.closed ? 'Le site est fermé : seuls les administrateurs peuvent entrer.' : 'Pendant une fermeture, seuls les administrateurs entrent. Une partie déjà commencée peut se terminer.' }), reason,
			create('div', { className: 'actions' }, button(r.closed ? 'Rouvrir le site' : 'Fermer le site', async () => {
				if (!r.closed && !confirm('Fermer le site à tous les joueurs ?')) return;
				await act('settings', { closed: !r.closed, reason: reason.value });
				await display();
			}, e2, r.closed ? '' : 'danger')), e2),
	];
}

async function settings() {
	const r = await read('settings');
	const GROUPS = {
		Jetons: { bonus: 'Bonus quotidien', start: 'Jetons d\'un nouveau joueur' },
		Boutique: { card: 'Prix d\'une carte', pack: 'Prix du lot de 10', ticket: 'Prix d\'un ticket de tombola', uncommon: 'Carte seule : chance d\'une normale (%)', rare: 'Carte seule : chance d\'une rare (%)' },
		Tournoi: { signup: 'Prix de l\'inscription', places: 'Joueurs par tournoi (2 à 6)', open: 'Heure d\'ouverture', close: 'Heure de fermeture', choice: 'Temps de choix par carte restante (secondes)',
			minutes: 'Durée de jeu (minutes)', prize1: 'Prix du 1er', prize2: 'Prix du 2e', prize3: 'Prix du 3e' },
		Forum: { wait: 'Attente entre deux messages (secondes)' },
	};
	const fields = {};
	const state = create('p', { className: 'status' }), error = create('p', { className: 'error' });
	return [...Object.entries(GROUPS).map(([g, l]) => block(g, ...Object.entries(l).map(([k, name]) => formRow(name, fields[k] = field({ type: 'number', value: r[k], min: 0 }))))),
		create('p', { textContent: 'Les changements comptent tout de suite, aussi sur la page d\'aide.' }),
		button('Enregistrer', async () => {
			state.textContent = '';
			await act('settings', Object.fromEntries(Object.entries(fields).map(([k, c]) => [k, c.value === '' ? null : +c.value])));
			state.textContent = 'Réglages enregistrés.';
		}, error), state, error];
}

async function log() {
	const content = create('div');
	const load = async (page = 1) => {
		const d = await read('log', { p: page });
		content.replaceChildren(table(['Date', 'Admin', 'Action', 'Joueur'], d.rows.map(l => row(when(l.created_at), l.admin, l.action, l.target ? playerLink(l.target, l.target_name) : l.target_name)), 'Aucune action pour l\'instant.'),
			pagination(d, p => load(p).catch(failed)));
	};
	await load();
	return [content];
}

let turn = 0;
async function display() {
	const name = Object.hasOwn(TABS, location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard', mine = ++turn;
	$('#tabs').replaceChildren(...Object.entries(TABS).map(([k, [t]]) => create('a', { href: '#' + k, textContent: t, className: k === name ? 'current' : '' })));
	try {
		const l = await TABS[name][1]();
		if (mine === turn) zone.replaceChildren(...l);
	} catch (e) {
		if (mine === turn) failed(e);
	}
}
addEventListener('hashchange', display);
await display();
