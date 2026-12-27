// Changement de page sans recharger le site : la barre et le menu restent, seul #page est remplacé. L'ancienne page reste affichée
// pendant que la nouvelle se construit, cachée, devant elle. Les parties, l'accueil et l'administration gardent un vrai chargement.

const PAGES = new Set(['aide', 'cartes', 'classement', 'forum', 'fruits', 'jetons', 'joueur', 'quetes', 'reglages']);
const FRESH = 10000;     // ms : page lue au survol de son lien, encore bonne au clic
const PATIENCE = 250;    // ms avant de montrer que ça charge
const EMPTY = 600;       // ms de construction au bout desquelles l'ancienne page s'en va quand même
const IMAGES = 150;      // ms d'attente des images à l'écran

const ROOT = new URL('./', location.href);
const nameOf = u => u.pathname.slice(ROOT.pathname.length);
const base = href => href.split('#')[0];
const reachable = u => u.origin === ROOT.origin && PAGES.has(nameOf(u)) && PAGES.has(document.body.dataset.page);

let quit = new AbortController();
// Annulé quand on quitte la page : à donner à tout ce qu'elle pose hors de #page
export const leaving = () => quit.signal;
// Réponse arrivée après le départ de la page qui l'attendait : jamais rendue
export function scoped(promise) {
	const { signal } = quit;
	return new Promise((ok, ko) => promise.then(v => signal.aborted || ok(v), e => signal.aborted || ko(e)));
}
// Défilement voulu par une page : une fois qu'elle est affichée
let landing = null;
export function landAt(f) {
	if (landing) landing = f;
	else f();
}

const files = new Map(), runs = new Map();
export const forget = () => files.clear();
const build = doc => doc.querySelector('meta[name="build"]')?.content;
const moduleOf = doc => new URL(doc.querySelector('script[type="module"][src]').getAttribute('src'), ROOT).href;
// Un module ne s'exécute qu'une fois par adresse : une adresse par visite
const visitOf = src => runs.has(src) ? `${src}?${runs.get(src)}` : src;

function read(url) {
	const key = base(url.href);
	let f = files.get(key);
	if (!f || Date.now() - f.at > FRESH) {
		const doc = fetch(key).then(async r => {
			const d = r.ok && !r.redirected && new DOMParser().parseFromString(await r.text(), 'text/html');
			if (!d || !d.getElementById('page') || build(d) !== build(document) || d.body.className !== document.body.className) throw new Error('vrai chargement');
			return d;
		});
		doc.catch(() => files.delete(key));
		files.set(key, f = { at: Date.now(), doc });
	}
	return f.doc;
}
const ahead = new Set();
function prepare(doc) {
	for (const href of [visitOf(moduleOf(doc)), ...[...doc.querySelectorAll('link[rel="modulepreload"]')].map(l => new URL(l.getAttribute('href'), ROOT).href)]) {
		if (ahead.has(href)) continue;
		ahead.add(href);
		document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', crossOrigin: '', href }));
	}
}

// Met a au niveau de b sans recréer ce qui n'a pas changé
function sync(a, b) {
	if (a.isEqualNode(b)) return;
	if (a.nodeType !== 1 || a.tagName !== b.tagName || a.childNodes.length !== b.childNodes.length) return a.replaceWith(document.importNode(b, true));
	for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
	for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
	const to = [...b.childNodes];
	[...a.childNodes].forEach((c, i) => sync(c, to[i]));
}
function visible(el) {
	const l = [...el.querySelectorAll('img')].filter(i => {
		const r = i.getBoundingClientRect();
		return r.width && r.bottom > 0 && r.top < innerHeight;
	});
	return Promise.race([Promise.allSettled(l.map(i => i.decode())), new Promise(r => setTimeout(r, IMAGES))]);
}

let ask = null, early = null, turn = 0, slow = 0, empty = 0, here = location.href;
const scrolls = new Map();
const waiting = on => document.documentElement.classList.toggle('loading', on);

// Données de la page : demandées dès le clic, en même temps que son fichier
export function pageData() {
	const p = early ?? ask(document.body.dataset.page, location.search);
	early = null;
	return p;
}

async function visit(url, { pop = false, keep = false } = {}) {
	const n = ++turn, name = nameOf(url), data = name === 'reglages' ? null : ask(name, url.search);
	data?.catch(() => { });
	clearTimeout(slow);
	slow = setTimeout(waiting, PATIENCE, true);
	let doc;
	try {
		doc = await read(url);
	} catch {
		if (n !== turn) return;
		if (pop || keep) location.reload();
		else location.href = url.href;
		return;
	}
	if (n !== turn) return;
	files.delete(base(url.href));
	prepare(doc);

	const y = scrollY;
	scrolls.set(base(here), y);
	quit.abort();
	quit = new AbortController();
	const { signal } = quit;
	early = data;
	clearTimeout(empty);
	if (landing) document.getElementById('page').remove();   // page quittée avant d'être montrée
	if (!pop) history[base(url.href) === base(here) ? 'replaceState' : 'pushState'](null, '', url.href);
	here = location.href;
	document.title = doc.title;
	document.body.dataset.page = name;
	for (const s of ['.mxlogged', '.mxmainmenu']) sync(document.querySelector(s), doc.querySelector(s));

	const old = document.getElementById('page'), el = document.importNode(doc.getElementById('page'), true), box = document.querySelector('.mxcontent');
	Object.assign(el.style, { position: 'absolute', width: old ? old.offsetWidth + 'px' : '100%', opacity: '0', pointerEvents: 'none' });
	// Devant l'ancienne : les recherches dans la page trouvent la nouvelle
	box.prepend(el);
	if (old) old.inert = true;
	landing = () => scrollTo(0, keep ? y : pop && scrolls.get(base(here)) || 0);
	empty = setTimeout(() => {
		box.style.minHeight = '100vh';
		old?.remove();
		scrollTo(0, 0);
	}, EMPTY);
	const src = moduleOf(doc), href = visitOf(src);
	runs.set(src, (runs.get(src) || 0) + 1);
	try {
		await import(/* @vite-ignore */ href);
		await visible(el);
	} catch (e) {
		if (signal.aborted) return;
		if (/module/i.test(e.message)) return location.reload();   // script introuvable : site mis à jour entre-temps
		console.error(e);
	}
	if (signal.aborted) return;
	clearTimeout(slow);
	clearTimeout(empty);
	waiting(false);
	old?.remove();
	box.style.minHeight = '';
	el.removeAttribute('style');
	const land = landing, at = location.hash && !pop && !keep && document.getElementById(decodeURIComponent(location.hash.slice(1)));
	landing = null;
	if (at) at.scrollIntoView();
	else land();
}

export function go(url) {
	const u = new URL(url, location.href);
	if (reachable(u)) visit(u);
	else location.href = u.href;
}
// La même page, avec ses nouvelles données
export function refresh() {
	const u = new URL(location.href);
	if (reachable(u)) visit(u, { keep: true });
	else location.reload();
}

const linkOf = e => {
	const a = e.target.closest?.('a[href]');
	if (!a || a.target && a.target !== '_self' || a.getAttribute('href').startsWith('#')) return null;
	const u = new URL(a.href);
	return reachable(u) ? u : null;
};
export function navStart(f) {
	ask = f;
	if (!PAGES.has(document.body.dataset.page)) return;
	runs.set(document.querySelector('script[type="module"][src]')?.src, 1);
	history.scrollRestoration = 'manual';
	addEventListener('pagehide', () => history.scrollRestoration = 'auto');
	addEventListener('click', e => {
		if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
		const u = linkOf(e);
		if (!u || u.hash && base(u.href) === base(location.href)) return;
		e.preventDefault();
		visit(u);
	});
	for (const type of ['pointerover', 'pointerdown']) addEventListener(type, e => {
		const u = linkOf(e);
		if (u) read(u).then(prepare, () => { });
	}, { passive: true });
	addEventListener('popstate', () => {
		const u = new URL(location.href);
		if (base(u.href) === base(here)) return;
		if (reachable(u)) visit(u, { pop: true });
		else location.reload();
	});
}
