import { screen, tokens } from './common.js';
import { COLLECTION } from './images.js';

await screen({
	width: 800, height: 420, images: COLLECTION, module: () => import('../collection/Main.js'),
	prepare: p => ({ dom: p.base.slice(0, -1), data: { ...p.data, _tokens: tokens } }),
});
