import { $, create, screen } from './common.js';
import { SCORE } from './images.js';
import { num } from './text.js';

// À points égaux, même rang seulement si le nombre de fruits mangés est le même
function old(l) {
	if (!l.length) return;
	const rank = x => l.findIndex(y => y.points === x.points && y.eaten === x.eaten) + 1;
	$('#oldranking').append(create('h2', {}, create('img', { src: 'img/twinoid.png', alt: '' }), 'Ancien Snake', create('small', { textContent: '(points Twinoid)' })),
		create('table', { className: 'list' }, ...l.map(x => create('tr', {}, create('td', { textContent: rank(x) }), create('td', {}, create('a', { href: 'joueur?id=' + x.id }, create('img', { src: x.avatar, alt: '' }), x.pseudo)),
			create('td', { textContent: num(x.eaten) + ' fruits mangés' }), create('td', {}, create('b', { textContent: num(x.points) + ' points' }))))));
}

await screen({
	width: 880, height: 420, images: SCORE, module: () => import('../score/Main.js'),
	prepare: p => {
		const { _olds, ...data } = p.data;
		old(_olds);
		return { dom: p.base.slice(0, -1), data };
	},
});
