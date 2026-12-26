// Les commentaires sous un replay, présentés comme les messages du forum
import { $, create } from './common.js';
import { action, editor, link, postItem, revealSpoilers, tryPost } from './posts.js';

export function showComments(game, me, { older, comments, mentions }) {
	const count = create('small'), list = create('ul', { className: 'msg' }), form = create('div');
	const none = create('p', { className: 'none', textContent: 'Aucun commentaire pour le moment.' });
	let busy = false;
	const previous = action('', async () => {
		if (busy) return;
		busy = true;
		const r = await tryPost('comment/list', { game, before: comments[0]?.id });
		busy = false;
		if (!r) return;
		older = r.older;
		comments.unshift(...r.comments);
		update(r.mentions);
	});
	const before = create('p', { className: 'older' }, previous);
	const erase = c => action('effacer', async () => {
		if (!confirm('Effacer ce commentaire ?') || !await tryPost('comment/erase', { id: c.id })) return;
		comments = comments.filter(x => x !== c);
		update();
	});

	function update(others) {
		Object.assign(mentions, others);
		const total = older + comments.length;
		count.textContent = `(${total})`;
		previous.textContent = older > 1 ? `Voir les ${older} commentaires précédents` : 'Voir le commentaire précédent';
		before.hidden = !older;
		none.hidden = total > 0;
		// Une couleur sur deux, comptée depuis le bas : elle ne change pas quand les précédents arrivent
		list.replaceChildren(...comments.map((c, i) => postItem(c, comments.length - i, mentions, () => c.deletable ? [erase(c)] : [])));
	}
	const write = () => form.replaceChildren(editor({
		name: 'Votre commentaire', max: 1000,
		send: async ({ text }) => {
			const r = await tryPost('comment/add', { game, text });
			if (!r) return false;
			comments.push(...r.comments);
			update(r.mentions);
			write();
			return true;
		},
	}));
	if (me) write();
	else form.append(create('p', { className: 'none' }, link('auth/etwin?replay=' + game, 'Connectez-vous'), ' pour commenter cette partie.'));

	const root = $('#comments');
	revealSpoilers(root);
	update();
	root.append(create('h2', {}, 'Commentaires', count), none, before, list, form);
}
