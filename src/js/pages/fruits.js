import { screen } from './common.js';
import { FRUIT } from './images.js';

await screen({
	width: 880, height: 424, images: FRUIT, module: () => import('../fruit/Main.js'),
	prepare: p => ({ data: p.data }),
});
