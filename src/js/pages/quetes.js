import { screen } from './common.js';
import { QUEST } from './images.js';

await screen({
	width: 834, height: 386, images: QUEST, module: () => import('../quest/Main.js'),
	prepare: p => ({ dom: p.base, data: p.data }),
});
