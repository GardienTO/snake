// Mise en forme des messages du forum : **gras**, //italique//, __souligné__, ~~barré~~, ||spoiler||, > citation, ## titre, adresses, smileys
import { Texts } from '../common/texts.js';
import { CODE, DICE, ROLL_RE } from '../common/dice.js';

export const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const fruitImage = f => `img/fruits/fruits_${String(f + 1).padStart(3, '0')}.gif`;
export const num = v => Number(v).toLocaleString('fr-FR');

const SMILEYS = [
	[':lol:', 'lol'], [':cool:', 'cool'], [':evil:', 'evil'], [':mad:', 'mad'], [':cry:', 'cry'], [':huh:', 'huh'], [':oops:', 'redface'], [':idea:', 'idea'],
	[':!:', 'exclaim'], [':?:', 'question'], [':arrow:', 'arrow'], [':nooo:', 'nooo'], [':keepcool:', 'keepcool'], [':dontcare:', 'dontcare'], [':lookup:', 'lookup'],
	[':chart:', 'chart'], [':yeah:', 'yeah'], [':rolleyes:', 'rolleyes'], [':surprised:', 'surprised'], [':twisted:', 'twisted'], [':love:', 'love'], [':jeton:', 'token'], [':calim:', 'calim'],
	[':x:', 'cross'], [';D', 'wink2'], [':D', 'happy'], [':)', 'smile'], [';)', 'wink'], [':(', 'sad'], [':o', 'eek'], [':p', 'razz'], [':?', 'confused'],
];
export const SMILEY_BAR = SMILEYS.map(([code, im]) => [code, im === 'token' ? 'img/muxxu/token.png' : `img/smile/${im}.gif`]);
const IMAGES = new Map(SMILEY_BAR);
const CODES = new RegExp(SMILEYS.map(([c]) => c.replace(/[^\w]/g, '\\$&')).join('|'), 'g');
export const diceImage = code => `img/jeux/${DICE.find(j => j[0] === code)[1]}.png`;
const roll = (code, value) => `<span class="roll" title="${DICE.find(j => j[0] === code)[2]}"><img src="${diceImage(code)}" alt="">${esc(value)}</span>`;
const URL_RE = /https?:\/\/[^\s<>"{}|\u0001]+/gi;

// mentions : { pseudo en minuscules : { id, pseudo } } ; preview : message pas encore envoyé, donc sans tirage
export function formatText(text, mentions = {}, preview = false) {
	// Liens et smileys attendent à l'abri : les « // » d'une adresse ne sont pas de l'italique
	const shelter = [];
	const keep = html => `\u0001${shelter.push(html) - 1}\u0001`;
	let h = String(text).replace(/\u0001/g, '').replace(URL_RE, u => {
		const end = /[.,;:!?)'»*\]]*$/.exec(u)[0], url = u.slice(0, u.length - end.length);
		return keep(`<a href="${esc(url)}" target="_blank" rel="noopener nofollow ugc">${esc(url.length > 70 ? url.slice(0, 55) + '…' + url.slice(-12) : url)}</a>`) + end;
	});
	h = h.replace(/\{fruit=(\d{1,3})\}/g, (m, f) => Texts[f]?.fruit ? keep(`<img src="${fruitImage(+f)}" class="fruit" alt="${esc(Texts[f].fruit)}" title="${esc(Texts[f].fruit)}">`) : '');
	h = h.replace(ROLL_RE, (m, code, value) => keep(roll(code, value)));
	if (preview) h = h.replace(CODE, (m, code) => keep(roll(code.toLowerCase(), '?')));
	h = h.replace(CODES, c => keep(`<img src="${IMAGES.get(c)}" alt="${esc(c)}">`));
	h = h.replace(/(^|[^\p{L}\p{N}_@-])@([\p{L}\p{N}_-]{2,20})/gu, (m, before, name) => {
		const j = Object.hasOwn(mentions, name.toLowerCase()) && mentions[name.toLowerCase()];
		return j ? before + keep(`<a href="joueur?id=${Number(j.id)}">@${esc(j.pseudo)}</a>`) : m;
	});
	h = esc(h)
		.replace(/^(?:&gt; .*(?:\n|$))+/gm, m => `<span class="quote">${m.trimEnd().replace(/^&gt; /gm, '')}</span>`)
		.replace(/^## (.+)\n?/gm, '<span class="posttitle">$1</span>')
		.replace(/\|\|([\s\S]+?)\|\|/g, '<span class="spoil" tabindex="0" title="Spoiler : cliquez pour le lire">$1</span>')
		.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>')
		.replace(/\/\/([\s\S]+?)\/\//g, '<em>$1</em>')
		.replace(/~~([\s\S]+?)~~/g, '<s>$1</s>')
		.replace(/__([\s\S]+?)__/g, '<u>$1</u>')
		.replace(/\n/g, '<br>');
	return h.replace(/\u0001(\d+)\u0001/g, (m, i) => shelter[i]);
}

export function when(t) {
	const d = new Date(t), elapsed = Date.now() - d, hour = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
	const midnight = new Date();
	midnight.setHours(0, 0, 0, 0);
	if (elapsed < 60000) return 'à l\'instant';
	if (elapsed < 3600000) return `il y a ${Math.floor(elapsed / 60000)} min`;
	if (d >= midnight) return `aujourd'hui à ${hour}`;
	if (d >= midnight - 86400000) return `hier à ${hour}`;
	return 'le ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: d.getFullYear() === midnight.getFullYear() ? undefined : 'numeric' }) + ` à ${hour}`;
}
