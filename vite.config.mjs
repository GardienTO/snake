// Construction du site : src/*.html -> public/, avec src/public/ copié tel quel
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const src = path.resolve(import.meta.dirname, 'src');
const pages = Object.fromEntries(fs.readdirSync(src).filter(f => f.endsWith('.html')).map(f => [f.slice(0, -5), path.join(src, f)]));

// Entrées du menu d'origine, dans l'ordre d'une capture d'époque : [numéro de l'image, page, texte, largeur]
const MENU = [[0, 'arene', 'Arène', 104], [1, 'quetes', 'Quêtes', 110], [2, 'fruits', 'Encyclopéfruit', 180], [7, 'tournoi', 'Tournoi', 120],
	[3, 'classement', 'Classement', 153], [5, 'cartes', 'Cartes', 108], [4, 'forum', 'Forum', 84]];
const GUEST_MENU = [[6, 'auth/etwin', 'Inscription', 150], MENU.find(m => m[1] === 'forum')];

// Chaque page ne contient que son titre (1re ligne, en commentaire) et son contenu
const LAYOUT = {
	name: 'cadre',
	transformIndexHtml: {
		order: 'pre',
		handler(html, { path: p }) {
			const name = path.basename(p, '.html');
			const title = /^<!--\s*(.*?)\s*-->/.exec(html)[1];
			const menu = (l, cls) => `<ul class="${cls}">${l.map(([n, page, text, w]) => `<li><a href="${page}" title="${text}" style="width:${w}px"${page === name ? ' class="current"' : ''}>`
				+ `<img src="img/menu/menu_${n}_${page === name ? 1 : 0}.gif" alt="${text}"><img src="img/menu/menu_${n}_2.gif" alt="" class="hover"></a></li>`).join('')}</ul>`;
			return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="darkreader-lock"><meta name="color-scheme" content="light only">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="Snake, le jeu de Motion Twin : un serpent, 301 fruits et 131 cartes.">
<link rel="icon" href="favicon.png" type="image/png">
<link rel="stylesheet" href="./css/site.css">
</head>
<body data-page="${name}" class="guest">
<div class="mxtophead">
<div class="mxtopmenu"><div class="mxtopmenucontent">
<a href="arene" class="mxminilogo" title="Snake"><img src="img/muxxu/minilogo.png" alt="Muxxu" width="55" height="16"></a>
<ul class="mxdirectnav"><li><a href="aide">Aide</a></li></ul>
<ul class="mxlogged"><!--me--></ul>
</div></div>
<div class="mxhead">
<a class="logo" href="arene" title="Jouer" aria-label="Snake : jouer"></a>
<nav class="mxmainmenu">${menu(MENU, 'members')}${menu(GUEST_MENU, 'guests')}</nav>
</div>
</div>
<main class="mxtopmaincontent"><div class="mxbottommaincontent"><div class="mxcontent">
<div id="page">
<!--announce-->${html.replace(/^<!--.*?-->\s*/, '')}
</div>
</div></div></main>
<footer class="mxbottom">
<a href="aide">Aide</a> · <a href="forum">Forum</a> · <a href="forum?t=-1">Règlement</a> · &copy; 2010 <a href="https://motion-twin.com/" target="_blank" rel="noopener"><img src="img/muxxu/logo_mt.gif" alt="Motion Twin" width="113" height="14"></a>
<div class="portnote">Portage HTML5 non officiel et non commercial de Snake.</div>
</footer>
<script type="module" src="./js/pages/${name}.js"></script>
</body>
</html>`;
		},
	},
};

// Empreinte de la construction : une page restée ouverte pendant une mise à jour se recharge au lieu de mélanger deux versions (nav.js)
const BUILD = {
	name: 'empreinte',
	transformIndexHtml: { order: 'post', handler: (html, { bundle }) => bundle && [{ tag: 'meta', injectTo: 'head', attrs: { name: 'build',
		content: crypto.createHash('sha256').update(Object.keys(bundle).sort().join()).digest('hex').slice(0, 12) } }] },
};

export default defineConfig({
	plugins: [LAYOUT, BUILD],
	root: src,
	publicDir: path.join(src, 'public'),
	base: './',
	build: {
		outDir: path.resolve(import.meta.dirname, 'public'),
		emptyOutDir: true,
		target: 'es2022',
		assetsInlineLimit: 0,
		modulePreload: { polyfill: false },
		chunkSizeWarningLimit: 900,
		rollupOptions: { input: pages },
	},
	logLevel: 'warn',
});
