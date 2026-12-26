import { Main } from '../../src/js/arene/Main.js';
import { Recording } from '../../src/js/common/recording.js';
import { BitmapData, registerImage } from '../../src/js/flash/index.js';
import { Screen } from '../../src/js/pix/index.js';
import { readImages } from './images.mjs';

// Le jeu du navigateur, sans affichage. Les images restent utiles : les zones de contact des fruits en dépendent.

export function loadImages(images = readImages()) {
	for (const { name, width, height, data } of images) registerImage(name, width, height, data);
}

export function headless() {
	Screen.prototype.update = () => { };
	// Le décor (sang, herbe) ne sert qu'à l'œil
	const draw = BitmapData.prototype.draw;
	BitmapData.prototype.draw = function (src, ...a) {
		if (this.width <= 32) draw.call(this, src, ...a);
	};
}

// Une seule partie par environnement : le jeu garde des tables modifiées d'une partie à l'autre
export function launch({ seed, hand, version, commands = null }) {
	Main.init();
	Main.launchGame(0, hand, seed, commands && Recording.write(commands), false, version);
	const g = Main.game;
	g.replaySpeed = null;
	// L'entraînement attend un clic sur sa fenêtre d'aide
	if (!g.snake) g.initIntro();
	return g;
}

export const done = g => g.action != null && g.gameLog.rec !== null;

export function report(g) {
	const l = g.gameLog;
	return {
		score: g.score,
		fruits: l.fruits.slice(),
		bonus: l.bonus.slice(),
		frutibar: l.frutipowerMax,
		length: l.lengthMax,
		duration: g.gtimer * 25,
		frames: g.rgtimer,
	};
}

// Rejoue une partie ; null si l'enregistrement s'arrête avant la mort du serpent
export function replay({ commands, ...game }) {
	const g = launch({ ...game, commands });
	let inGame = null;
	for (let i = 0, max = commands.length + 5000; i < max; i++) {
		if (inGame && g.action === inGame && g.recordPos >= g.record.length) return null;
		g.update();
		if (!inGame && g.playTime > 0) inGame = g.action;
		if (done(g)) return report(g);
	}
	return null;
}
