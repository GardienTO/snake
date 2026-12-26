import { screen } from './common.js';
import { ARENA } from './images.js';

addEventListener('snake:_twSignUp', () => location.href = 'auth/etwin');

await screen({
	width: 800, height: 420, images: ARENA, module: () => import('../arene/Main.js'), public: true,
	prepare: () => ({
		mode: 'demo',
		slogan: 'Choisissez une stratégie grâce aux 131 cartes de l\'arène !;Collectionnez plus de 300 fruits et percez leurs mystères !;Comparez vos scores dans un classement exclusif à votre groupe d\'amis.',
	}),
});
