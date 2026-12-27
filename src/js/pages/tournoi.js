import { screen, tokens } from './common.js';
import { ARENA } from './images.js';
import { Data } from '../common/Data.js';

addEventListener('snake:_title', e => document.title = e.detail[0] + ' - Snake');
await screen({
	width: 800, height: 420, images: ARENA, module: () => import('../arene/Main.js'),
	prepare: p => {
		const r = p.data._rules;
		[Data.DRAFT_TIME_OPEN, Data.DRAFT_TIME_CLOSE] = r.hours;
		Object.assign(Data, { DRAFT_COST: r.signup, DRAFT_PLAYER_MAX: r.places, DRAFT_PRIZES: r.prizes });
		return { mode: 'browser', dom: p.base + 'tournoi', data: { ...p.data, _tokens: tokens } };
	},
});
