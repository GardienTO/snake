// Pages construites par Vite (public/), complétées par la barre du joueur
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE, ROOT } from '../config.mjs';
import { HttpError } from '../core/errors.mjs';
import { avatarUrl, bonusReady, isAdmin } from '../game/players.mjs';
import { settings } from '../game/settings.mjs';
import { CLOSED } from './api.mjs';

export const PUBLIC = path.join(ROOT, 'public');
const PRIVATE_PAGES = ['arene', 'tournoi', 'cartes', 'classement', 'fruits', 'quetes', 'jetons'];
const PUBLIC_PAGES = ['joueur', 'forum', 'aide', 'replay', 'reglages'];
// Adresses du site d'origine
const OLD_URLS = { game: 'arene', draft: 'tournoi', card: 'cartes', rank: 'classement', quests: 'quetes', help: 'aide' };

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const bar = j => j ? `<li class="token"><a href="jetons" title="Vos jetons Muxxu"><span id="mxtokens">${j.tokens}</span> <img src="img/muxxu/token.png" alt="jetons" width="17" height="17">${bonusReady(j) ? `<b id="mxbonus" title="Bonus quotidien à recevoir">+${settings.bonus}</b>` : ''}</a></li>
<li class="prevuser"><a href="joueur?id=${j.id}" title="Ma page"><img src="${esc(avatarUrl(j.id, j.avatar))}" class="avatar" alt="" width="24" height="24"> ${esc(j.pseudo)}</a></li>
${isAdmin(j) ? '<li class="adminlink"><a href="admin">Admin</a></li>\n' : ''}<li class="logout"><a href="#" data-logout>Déconnexion</a></li>`
	: '<li class="mxconnect"><a href="auth/etwin">Se connecter</a></li>';

export function siteRoutes(playerOf) {
	const r = express.Router();
	const send = async (name, j, res) => {
		if (settings.closed && name !== 'index' && !isAdmin(j)) throw new HttpError(settings.reason || CLOSED, 503);
		const html = await fs.readFile(path.join(PUBLIC, name + '.html'), 'utf8');
		res.set('Cache-Control', 'private, no-cache').type('html')
			.send(html.replace('<!--me-->', () => bar(j)).replace('<!--announce-->', () => settings.announce ? `<p class="announce">${esc(settings.announce)}</p>` : '').replace('class="guest"', j ? 'class="logged"' : 'class="guest"'));
	};
	r.get('/', async (req, res) => {
		const j = await playerOf(req, res);
		if (j && (!settings.closed || isAdmin(j))) return res.redirect(BASE + 'arene');
		await send('index', null, res);
	});
	for (const p of PRIVATE_PAGES) r.get('/' + p, async (req, res) => {
		const j = await playerOf(req, res);
		if (!j) return res.redirect(BASE);
		await send(p, j, res);
	});
	r.get('/admin', async (req, res) => {
		const j = await playerOf(req, res);
		if (!isAdmin(j)) throw new HttpError('Cette page n\'existe pas.', 404);
		await send('admin', j, res);
	});
	for (const p of PUBLIC_PAGES) r.get('/' + p, async (req, res) => send(p, await playerOf(req, res), res));
	for (const [a, p] of Object.entries(OLD_URLS)) r.get('/' + a, (req, res) => res.redirect(BASE + p));
	r.get('/game/replay', (req, res) => res.redirect(BASE + 'replay?' + new URLSearchParams({ id: String(req.query.id ?? '') })));
	r.use('/assets', express.static(path.join(PUBLIC, 'assets'), { immutable: true, maxAge: '1y', index: false }));
	r.use(express.static(PUBLIC, { index: false, maxAge: '1h' }));
	return r;
}
