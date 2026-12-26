import { Main } from './Main.js';
import { Cs } from './Cs.js';
import { FlashScreen } from './fx/FlashScreen.js';
import { bind } from '../common/compat.js';
import { Recording } from '../common/recording.js';

// Une partie ne se rembobine pas : pour revenir en arrière, on la relance et on la recalcule sans la dessiner.
export class Replay {
	static BUDGET = 22;
	static END = Infinity;

	constructor(d) {
		this.d = d;
		this.total = Recording.read(d._rec).filter(c => c < 3).length;
		this.paused = false;
		this.target = null;
		this.launch();
	}
	launch() {
		const d = this.d, speed = this.game ? this.game.replaySpeed || this.speedBefore : Cs.option('replaySpeed', 0);
		this.speedBefore = 0;
		const image = this.game?.screen.bitmapData.clone();
		Main.clear();
		this.started = this.dead = false;
		Main.launchGame(d._id, d._hand, d._sid, d._rec, false, d._v);
		this.game = Main.game;
		this.game.replaySpeed = speed;
		this.game.showPlayer(d._player, d._score, d._dateString);
		if (image) this.game.screen.bitmapData.draw(image);
	}
	get results() {
		return this.game.results;
	}
	get position() {
		return this.dead ? this.total : this.started ? Math.min(this.game.rgtimer, this.total) : 0;
	}
	get speed() {
		return this.game.replaySpeed;
	}
	set speed(v) {
		this.speedBefore = 0;
		this.game.replaySpeed = Math.max(0, Math.min(5, v));
	}
	goTo(n) {
		this.target = n === Replay.END ? n : Math.max(0, Math.min(this.total, Math.round(n)));
	}
	toggle() {
		this.paused = !this.paused;
	}
	step() {
		const g = this.game;
		// Effets d'écran d'un pas qui n'a pas été dessiné : ils s'ajouteraient tous à la prochaine image
		g.screen.nextFilters = [];
		g.update();
		if (!this.started) this.started = g.playTime > 0;
		// Avec un Ankh le serpent repart : la partie est finie quand l'enregistrement l'est aussi
		else if (!this.dead && (g.results || g.rgtimer >= this.total && g.action !== bind(g, g.updatePlay))) {
			this.dead = true;
			// La fin et les résultats se regardent à vitesse normale ; la vitesse choisie revient si on relance le replay
			this.speedBefore = g.replaySpeed;
			g.replaySpeed = 0;
		}
	}
	arrived() {
		return this.target === Replay.END ? this.results : this.dead || this.started && this.position >= this.target;
	}
	image() {
		if (this.target !== null) {
			if (this.target !== Replay.END && (this.dead || this.position > this.target)) this.launch();
			const start = performance.now();
			this.game.willDraw = false;
			while (!this.arrived() && performance.now() - start < Replay.BUDGET) this.step();
			const { screen } = this.game;
			screen.x = screen.y = 0;
			if (!this.arrived()) return;
			this.target = null;
			// Les cartes se retournent au rythme de l'écran : après un saut, elles sont déjà en place
			for (const c of this.game.cards) c.settle();
			for (const e of this.game.effects.filter(e => e instanceof FlashScreen)) e.kill();
			screen.update();
			return;
		}
		if (this.paused) return this.game.screen.update();
		const n = 2 ** this.speed;
		for (let i = 0; i < n; i++) {
			this.game.willDraw = i === n - 1 || this.speed === 0;
			this.step();
			if (this.dead && this.speed === 0 && !this.game.willDraw) {
				this.game.screen.update();
				break;
			}
		}
	}
}
