import { screen } from './common.js';
import { ARENA } from './images.js';

await screen({
	width: 800, height: 420, images: ARENA, module: () => import('../arene/Main.js'),
	prepare: p => ({ mode: 'browser', dom: p.base + 'arene', data: p.data }),
});
