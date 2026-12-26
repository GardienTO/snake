import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Worker } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import { bot, db, launchServer, linkTwinoid } from './helpers.mjs';
import { CardType } from '../src/js/common/CardType.js';
import { formatText } from '../src/js/pages/text.js';
import { Data } from '../src/js/common/Data.js';

// Ouvre les pages construites (npm run build) dans un document factice : attrape les erreurs de démarrage et d'affichage

const skip = !existsSync(new URL('../public/index.html', import.meta.url)) && 'site non construit';
let s, a;
before(async () => {
	s = await launchServer();
	a = await s.player('alice');
});
after(() => s.close());

const open = (page, cookie, search = '', extra = {}) => new Promise((ok, ko) => {
	const w = new Worker(new URL('./fake-page.mjs', import.meta.url), { workerData: { url: s.url, page, cookie, search, ...extra } });
	w.on('message', ok);
	w.on('error', ko);
});

test('écrans du jeu', { skip }, () => Promise.all(['arene', 'cartes', 'classement', 'fruits', 'quetes', 'tournoi'].map(async page => {
	const r = await open(page, a.cookie);
	assert.deepEqual(r.errors, [], page);
	assert.ok(r.images > 0, page + ' : aucune image dessinée');
	assert.ok(r.colors > 8, `${page} : image presque vide (${r.colors} couleurs)`);
})));
test('page d\'accueil, sans connexion', { skip }, async () => {
	const r = await open('index', '');
	assert.deepEqual(r.errors, []);
	assert.ok(r.colors > 8);
	const h = await (await fetch(s.url)).text();
	assert.match(h, /href="auth\/etwin">Se connecter/);
	assert.doesNotMatch(h, /<form|<input/);
	const f = await open('forum', '');
	assert.deepEqual(f.errors, []);
	assert.match(f.text, /Connectez-vous/);
});
test('page d\'un joueur', { skip }, async () => {
	await db.exec('INSERT INTO fruits (player, fruit, n) VALUES ($1, 0, 500), ($1, 1, 499)', a.id);
	const r = await open('joueur', a.cookie, '?id=' + a.id);
	assert.deepEqual(r.errors, []);
	assert.match(r.text, /alice/);
	assert.match(r.text, /Collection de cartes/);
	assert.doesNotMatch(r.text, /Titres/);
	assert.match(r.text, /Changer d'avatar/);
	assert.match(r.text, /Cartes différentes\s+7 \/ 130\s+Cartes au total\s+7\s+Quêtes\s+0 \/ 7\s/);
	assert.match(r.text, /Jouer\s+Réglages/);
	assert.match(r.text, /Fruits découverts\s+2 \/ 301\s+Images de fruits\s+1 \/ 301/);
	assert.match(r.text, /×500/);
	assert.match(r.text, /×499/);
	assert.match(r.text, /On gagne l'image d'un fruit quand on l'a mangé 500 fois, toutes parties confondues/);
	assert.equal(r.text.split('Images de fruits').at(-1).split('?').length - 1, 299, 'une silhouette par fruit inconnu');
});
test('commentaires sous un replay', { skip }, async () => {
	const c = await s.player('spectateur'), hand = [CardType.WINDMILL_SMALL, CardType.SALT], { rec, report } = await bot(78, hand);
	const id = await db.val('INSERT INTO games (player, seed, hand, version, state, score, rec, ended_at) VALUES ($1, 78, $2, 2, \'done\', $3, $4, now()) RETURNING id', c.id, JSON.stringify(hand), report.score, rec);
	await db.exec('INSERT INTO comments (game, player, text) SELECT $1, $2, \'**avis** \' || i || \' :)\' FROM generate_series(1, 23) i', id, c.id);
	const [member, guest] = await Promise.all([c.cookie, ''].map(cookie => open('replay', cookie, '?id=' + id)));
	for (const r of [member, guest]) {
		assert.deepEqual(r.errors, []);
		assert.ok(r.colors > 8);
		assert.match(r.text, /Commentaires\s+\(23\)/);
		assert.match(r.text, /Voir les 3 commentaires précédents/);
		assert.match(r.text, /avis\s+23/);
	}
	assert.match(member.text, /effacer[\s\S]*Votre commentaire/);
	assert.match(guest.text, /Connectez-vous\s+pour commenter/);
	assert.doesNotMatch(guest.text, /effacer|Votre commentaire/);
	const none = await open('replay', c.cookie, '?id=999999');
	assert.doesNotMatch(none.text, /Commentaires/);
});
test('récompense débloquée', { skip }, async () => {
	const c = await s.player('chanceux');
	await db.exec('UPDATE players SET lotteries = 1 WHERE id = $1', c.id);
	assert.equal((await open('joueur', c.cookie, '?id=' + c.id)).toast, '', 'rien pour celles d\'avant');
	await db.exec('UPDATE players SET lotteries = 3 WHERE id = $1', c.id);
	const r = await open('arene', c.cookie);
	assert.deepEqual(r.errors, []);
	assert.match(r.toast, /Récompense débloquée !\s*Bordé de nouilles/);
	assert.doesNotMatch(r.toast, /Gros chanceux/);
	assert.equal((await open('arene', c.cookie)).toast, '', 'une seule fois');
});
test('partie jamais reçue par le serveur : renvoyée à la page suivante', { skip }, async () => {
	const c = await s.player('coupure'), hand = [CardType.WINDMILL_SMALL, CardType.SALT];
	const key = 'snake:unsent:' + c.id, lost = { _id: 999999, _score: 5, _record: '' };
	const id = await db.val('INSERT INTO games (player, seed, hand, version, started_at) VALUES ($1, 77, $2, 2, now() - interval \'1 hour\') RETURNING id', c.id, JSON.stringify(hand));
	const { rec, report } = await bot(77, hand);
	const r = await open('joueur', c.cookie, '?id=' + c.id, { memory: { [key]: JSON.stringify([lost, { _id: id, _score: report.score, _record: rec }]) } });
	assert.deepEqual(r.errors, []);
	assert.equal(r.memory[key], '[]');
	assert.equal(await db.val('SELECT score FROM games WHERE id = $1', id), report.score);
	assert.match(r.text, /restée en attente d'envoi, est maintenant enregistrée/);
});
test('meilleures parties par période', { skip }, async () => {
	const c = await s.player('periode');
	for (const [score, age] of [[111, '0 days'], [77777, '400 days']]) await db.exec(`INSERT INTO games (player, state, score, hand, seed, ended_at) VALUES ($1, 'done', $2, '[]', 1, now() - $3::interval)`, c.id, score, age);
	const view = async click => {
		const r = await open('joueur', c.cookie, '?id=' + c.id, click ? { click } : {});
		assert.deepEqual(r.errors, []);
		return r.text.split('Meilleures parties')[1].split('Collection de cartes')[0];
	};
	const all = await view();
	assert.match(all, /Cette semaine\s*Ce mois-ci\s*Cette année\s*Depuis toujours/);
	assert.match(all, /77\s777.*111/s);
	for (const p of ['Cette semaine', 'Ce mois-ci', 'Cette année']) {
		const t = await view(p);
		assert.match(t, /111/);
		assert.doesNotMatch(t, /77\s777/);
	}
});
test('ancien Snake de Twinoid à côté du pseudo', { skip }, async () => {
	const [c, d] = [await s.player('nostalgique'), await s.player('passant')];
	linkTwinoid('nostalgique', 12, { stats: [{ stat_key: 'a', score: 1234 }, { stat_key: 'km', score: 2 }], rewards: [{ achievement_key: '33_a_0' }, { achievement_key: '33_questa_0' }] });
	const voir = async (cookie, click) => {
		const r = await open('joueur', cookie, '?id=' + c.id, click ? { click } : {});
		assert.deepEqual(r.errors, []);
		return r;
	};
	const before = await voir(c.cookie, 'Vous jouiez à Snake sur Twinoid ?');
	assert.ok(before.dialog);
	assert.match(before.text, /Vous jouiez déjà à Snake sur Twinoid.*Récupérer mes stats\s+Fermer/s);
	assert.doesNotMatch((await voir(d.cookie)).text, /Twinoid/);
	await c.post('api/twinoid', {});
	const mine = await voir(c.cookie, 'Ancien Snake de Twinoid : 16 points'), other = await voir(d.cookie, 'Ancien Snake de Twinoid : 16 points');
	assert.match(mine.text, /nostalgique\s+16\s.*compte Twinoid Ancien nostalgique.*Fruits mangés\s+1\s236\s+Fruits découverts\s+1 \/ 301.*Serpentin.*Relire\s+Retirer de ma page\s+Fermer/s);
	assert.match(other.text, /compte Twinoid Ancien nostalgique/);
	assert.doesNotMatch(other.text, /Relire/);
	const rank = await open('classement', d.cookie);
	assert.deepEqual(rank.errors, []);
	assert.match(rank.text, /Ancien Snake.*nostalgique.*1\s236 fruits mangés.*16 points/s);
});
test('réglages', { skip }, async () => {
	const memory = { 'so:snake': JSON.stringify({ controlType: 2, controlRepeat: 9, gore: false, stains: false, keys: [49, 90, 69, 82, 84, 89], shakes: false, large: true }) };
	const r = await open('reglages', a.cookie, '', { memory });
	assert.deepEqual(r.errors, []);
	assert.match(r.text, /Contrôles.*Clavier B.*Touches des cartes.*Mouvements fluides.*Sang.*Replays/s);
	assert.deepEqual(JSON.parse(r.memory['so:snake']), JSON.parse(memory['so:snake']), 'ouvrir la page ne change rien');
	const game = await open('arene', a.cookie, '', { memory });
	assert.deepEqual(game.errors, []);
	const d = await open('reglages', a.cookie, '', { memory, click: 'Tout remettre par défaut' });
	assert.deepEqual(JSON.parse(d.memory['so:snake']), { controlType: 0, controlRepeat: 0, gore: true });
});
test('tri de la collection, gardé d\'une page à l\'autre', { skip }, async () => {
	const { Data } = await import('../src/js/common/Data.js');
	const { Texts } = await import('../src/js/common/texts.js');
	const infos = r => r.cards.slice(-130).map(n => Data.CARDS[Texts.findIndex(t => t.name === n)]);
	const drop = l => l.every((x, i) => !i || x <= l[i - 1]);
	const r1 = await open('joueur', a.cookie, '?id=' + a.id);
	assert.ok(drop(infos(r1).map(c => c.mojo)), 'par points au départ');
	assert.deepEqual(r1.cards.slice(-130).slice(0, 9), ['Ankh', 'Marteau', 'Anabolys', 'Pioche', 'Bottes', 'Ressort', 'G.Moulin', 'Feuille', 'Croissant'], 'même ordre que la bande de l\'arène');
	const r2 = await open('joueur', a.cookie, '?id=' + a.id, { click: 'Rareté' });
	const b = await s.player('voisine');
	const r3 = await open('joueur', a.cookie, '?id=' + b.id, { memory: r2.memory });
	for (const r of [r2, r3]) {
		assert.deepEqual(r.errors, []);
		assert.ok(!r.cards.slice(-130).includes('Essai'));
		assert.match(r.text, /\/ 130/);
		assert.ok(drop(infos(r).map(c => 'CUR'.indexOf(c.freq) * 100 + c.mojo)), 'rares, puis normales, puis communes');
	}
	assert.ok(drop(infos(await open('joueur', b.cookie, '?id=' + a.id, { memory: r2.memory })).map(c => c.mojo)), 'chacun son tri');
});
test('jetons, aide et forum', { skip }, async () => {
	assert.match(formatText('10 :jeton:'), /^10 <img src="img\/muxxu\/token\.png" alt=":jeton:">$/);
	const { id } = await a.post('api/forum/thread', { title: 'Mon <record>', text: '**Bravo** <script>x</script> http://exemple.fr/a//b :)' });
	await db.exec('UPDATE forum_posts SET created_at = created_at - interval \'1 minute\'');
	const { id: des } = await a.post('api/forum/thread', { title: 'Dés', text: 'Je lance {d6} !' });
	await Promise.all([['jetons', '', /Bonus quotidien.*Cadeau de bienvenue/s], ['aide', '', /Dynamite.*Carte verte/s], ['forum', '', /Mon <record>/],
		['forum', '?t=' + id, /Bravo.*&lt;script&gt;x&lt;\/script&gt;.*Votre réponse.*Aperçu/s], ['forum', '?t=' + des, /Je lance\s+[1-6]\s+!/], ['forum', '?t=-1', /Restez courtois/], ['forum', '?nouveau', /Nouveau sujet/]].map(async ([page, search, expected]) => {
		const r = await open(page, a.cookie, search);
		assert.deepEqual(r.errors, [], page + search);
		assert.match(r.text, expected);
	}));
});
test('barre rouge, menu et logo de chaque page', { skip }, async () => {
	const read = async (page, cookie) => (await fetch(s.url + page, { headers: { cookie } })).text();
	for (const page of ['arene', 'cartes', 'classement', 'fruits', 'quetes', 'tournoi', 'jetons', 'forum', 'aide', 'joueur']) {
		const h = await read(page, a.cookie);
		assert.match(h, /class="logged"/, page);
		assert.match(h, /id="mxtokens">\d+<.*alice/s, page);
		assert.match(h, /class="logo" href="arene"/, page);
		assert.match(h, /class="mxbottom"/, page);
	}
	assert.match(await read('', ''), /class="guest".*Se connecter/s);
	assert.doesNotMatch(await read('forum', ''), /mxtokens|<!--me-->/);
});
test('récompenses sur 1 000 points', { skip }, async () => {
	const c = await s.player('recompense');
	const voir = async () => {
		const r = await open('joueur', c.cookie, '?id=' + c.id, { click: 'Voir les récompenses' });
		assert.deepEqual(r.errors, []);
		assert.ok(r.dialog, 'le détail s\'ouvre au clic');
		return r.rewards.filter(Boolean).length + ' sur ' + r.rewards.length + r.text;
	};
	assert.match(await voir(), /^0 sur 12.*20 000.*30 000 pile.*300 fruits.*5 fois.*0\s+\/ 1.000 points.*Bordé de nouilles.*0 \/ 3.*Images de fruits.* 0 \/ 301, 0 points/s);
	// Une tombola (2 parts) et quatre images (4 parts) : 6 parts sur 372
	await db.exec('UPDATE players SET lotteries = 1 WHERE id = $1', c.id);
	await db.exec('INSERT INTO fruits (player, fruit, n) SELECT $1, f, 500 FROM generate_series(10, 13) f', c.id);
	assert.match(await voir(), /^1 sur 12.*16\s+\/ 1.000 points.*1 \/ 3.*4 \/ 301, 11 points/s);
	// Tout gagné
	await db.exec('UPDATE players SET lotteries = 3, tournaments = 5 WHERE id = $1', c.id);
	await db.exec('INSERT INTO fruits (player, fruit, n) SELECT $1, f, 1000 FROM generate_series(0, 300) f ON CONFLICT DO NOTHING', c.id);
	await db.exec('INSERT INTO cards (player, type, n) SELECT $1, t, 1 FROM generate_series(0, $2::int) t ON CONFLICT DO NOTHING', c.id, Object.keys(CardType).length - 1);
	for (const t of [...Data.QUEST_CARDS, CardType.BOUNTY]) await db.exec('INSERT INTO quests (player, card) VALUES ($1, $2)', c.id, t);
	assert.match(await voir(), /^12 sur 12.*1.000\s+\/ 1.000 points.*301 \/ 301, 809 points/s);
});
test('administration', { skip }, async () => {
	await db.exec('UPDATE players SET admin = TRUE WHERE id = $1', a.id);
	await Promise.all([['', /Inscriptions.*Serveur.*Node v/s], ['players', /alice.*admin/s], ['games', /Meilleurs scores/], ['moderation', /Derniers messages/],
		['gifts', /Offrir/], ['announce', /Fermer le site/], ['settings', /Bonus quotidien/], ['log', /Aucune action/]].map(async ([tab, expected]) => {
		const r = await open('admin', a.cookie, '#' + tab);
		assert.deepEqual(r.errors, [], tab);
		assert.match(r.text, expected);
	}));
	assert.match(await (await fetch(s.url + 'arene', { headers: { cookie: a.cookie } })).text(), /class="prevuser".*href="admin">Admin<.*class="logout"/s);
});
test('bonus déjà reçu', { skip }, async () => {
	await a.post('api/bonus');
	const r = await open('jetons', a.cookie);
	assert.deepEqual(r.errors, []);
	assert.match(r.text, /Bonus quotidien.*Revenez demain/s);
});
