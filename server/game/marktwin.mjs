// Messages échangés avec le forum d'Eternaltwin : il reçoit du Marktwin et ne rend que du HTML
import { DICE, ROLL_RE } from '../../src/js/common/dice.js';
import { Texts } from '../../src/js/common/texts.js';

const URL_RE = /https?:\/\/[^\s<>"{}|\u0001]+/gi;
const protect = s => s.replace(/[\\`[_*~|]/g, '\\$&');

function line(s) {
	const title = /^## (.+)$/.exec(s), shelter = [];
	const keep = t => `\u0001${shelter.push(t) - 1}\u0001`;
	s = (title?.[1] ?? s).replace(/\u0001/g, '')
		.replace(URL_RE, u => keep(protect(u)))
		.replace(ROLL_RE, (m, code, value) => keep(`_${protect(`${DICE.find(j => j[0] === code)[2]} : ${value}`)}_`))
		.replace(/\{fruit=(\d{1,3})\}/g, (m, f) => Texts[f]?.fruit ? keep(`_${protect(Texts[f].fruit)}_`) : '')
		.replace(/\\/g, '\\\\').replace(/[`[]/g, '\\$&')
		// « :mot: » serait une icône d'Eternaltwin, et un « _ » seul commencerait un italique
		.replace(/:(?=[a-z0-9_-]+:)/g, '\\:').replace(/(^|[^_])_(?!_)/g, '$1\\_')
		.replace(/\/\/([\s\S]+?)\/\//g, '_$1_')
		.replace(/\u0001(\d+)\u0001/g, (m, i) => shelter[i]);
	return title ? `**${s}**` : s;
}

export function toMarktwin(text) {
	const l = text.split('\n'), output = [];
	for (let i = 0; i < l.length; i++) {
		if (!l[i].startsWith('> ')) {
			output.push(line(l[i]));
			continue;
		}
		const quote = [];
		for (; l[i]?.startsWith('> '); i++) quote.push(line(l[i].slice(2)));
		i--;
		output.push(`[quote]${quote.join('\n')}[/quote]`);
	}
	return output.join('\n');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: '\u00a0' };
const decode = s => s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi, (m, hexa, decimal, name) => {
	if (name) return ENTITIES[name.toLowerCase()] ?? m;
	const n = hexa ? parseInt(hexa, 16) : Number(decimal);
	return n > 31 && n < 0x110000 && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : '';
});
const attribute = (a, name) => decode(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i').exec(a)?.[1] ?? '');
// Icônes d'Eternaltwin qui ont leur smiley ici
const ICONS = {
	'hordes-smile': ':)', 'hordes-sad': ':(', 'hordes-blink': ';)', 'hordes-surprise': ':o', 'hordes-lol': ':D', 'hordes-hmm': ':?',
	'hordes-grr': ':mad:', 'hordes-hangry': ':evil:', 'hordes-horreur': ':surprised:', 'hordes-iloveu': ':love:', 'hordes-calim': ':calim:',
};
const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'wbr', 'col']);
const BLOCK_TAGS = new Set(['p', 'div', 'ul', 'ol', 'li', 'pre', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'details', 'summary', 'table', 'tr']);
const STYLES = { strong: '**', b: '**', em: '//', i: '//', u: '__', ins: '__', s: '~~', del: '~~', strike: '~~' };

// Ce que devient le contenu d'une balise
function convert(tag, attributes, text) {
	const cls = ` ${attribute(attributes, 'class')} `, t = text.trim();
	const mark = STYLES[tag] ?? (cls.includes(' strikethrough ') ? '~~' : cls.includes(' mkt-spoiler ') ? '||' : null);
	if (mark) return t && mark + text + mark;
	const icon = / mkt-icon-([a-z0-9_-]+) /.exec(cls)?.[1];
	if (icon) return ICONS[icon] ?? `:${icon}:`;
	if (cls.includes(' mkt-user ')) return t && '@' + t.replace(/^@/, '');
	if (cls.includes(' mkt-quoteauthor ')) return t && `${t} a écrit :\n`;
	if (cls.includes(' mkt-rpauthor ')) return t && `${t} : `;
	if (tag === 'blockquote') return t.split('\n').map(l => '> ' + l).join('\n');
	if (tag === 'li') return '• ' + t;
	const href = tag === 'a' ? attribute(attributes, 'href') : '';
	return !/^https?:\/\/\S+$/i.test(href) ? text : !t || t === href ? href : `${t} (${href})`;
}

export function fromHtml(html) {
	const stack = [{ text: '' }];
	const add = s => stack.at(-1).text += s;
	const newLine = () => stack.at(-1).text && !stack.at(-1).text.endsWith('\n') && add('\n');
	const close = () => {
		const { tag, attributes, text } = stack.pop(), block = BLOCK_TAGS.has(tag);
		if (block) newLine();
		add(convert(tag, attributes, text));
		if (block) newLine();
	};
	for (const [m, end, name, attributes, text] of html.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9]*)((?:[^>"]|"[^"]*")*)>|([^<]+)|</gi)) {
		if (m.startsWith('<!--')) continue;
		const tag = name?.toLowerCase();
		if (!tag) add(decode(stack.some(e => e.tag === 'pre') ? m : (text ?? m).replace(/\r?\n/g, '')));
		else if (tag === 'br') add('\n');
		else if (VOID_TAGS.has(tag)) add(attribute(attributes, 'alt'));
		else if (!end) stack.push({ tag, attributes, text: '' });
		else {
			const i = stack.findLastIndex(e => e.tag === tag);
			while (i > 0 && stack.length > i) close();
		}
	}
	while (stack.length > 1) close();
	return stack[0].text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
