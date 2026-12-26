import { $, create, load, loginLink, message, post, updateTokens } from './common.js';
import { num } from './text.js';

const token = () => create('img', { src: 'img/muxxu/token.png', alt: 'jetons', width: 17, height: 17 });

function display(d) {
	updateTokens(d.tokens, d.ready);
	const b = create('button', { textContent: d.ready ? 'Recevoir' : 'Revenez demain', disabled: !d.ready });
	const error = create('p', { className: 'error' });
	b.onclick = async () => {
		b.disabled = true;
		try {
			display(await post('api/bonus'));
		} catch (e) {
			error.textContent = e.message;
		}
	};
	$('#tokens').replaceChildren(
		create('p', { className: 'balance' }, 'Vous avez ', create('b', { textContent: num(d.tokens) }), ' ', token()),
		create('div', { className: 'pack' + (d.ready ? '' : ' received') }, create('b', {}, '+' + d.bonus + ' ', token()), 'Bonus quotidien', create('br'), b), error,
		create('h2', { textContent: 'Historique' }),
		create('table', { className: 'list' }, create('tr', {}, ...['Date', 'Jetons', 'Opération'].map(t => create('th', { textContent: t }))),
			...d.history.map(h => create('tr', {}, create('td', { textContent: new Date(h.created_at).toLocaleDateString('fr-FR') }),
				create('td', { className: h.n > 0 ? 'plus' : 'minus', textContent: (h.n > 0 ? '+' : '') + num(h.n) }), create('td', { textContent: h.label })))),
		create('div', { className: 'pages' },
			d.page > 1 ? create('a', { href: 'jetons?p=' + (d.page - 1), textContent: '« Plus récentes' }) : create('span'),
			d.more ? create('a', { href: 'jetons?p=' + (d.page + 1), textContent: 'Plus anciennes »' }) : create('span')));
}

try {
	const p = await load();
	if (p.me) display(p.data);
	else message('Connectez-vous pour voir vos jetons.', loginLink());
} catch (e) {
	message(e.message);
}
