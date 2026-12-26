import { Codec } from '../common/Codec.js';
import { Recording } from '../common/recording.js';
import { Main } from './Main.js';

// Envoie les commandes au serveur pendant la partie. Un envoi raté est repris par le suivant.
const STEP = 400, PATIENCE = 8000;

export class Live {
	constructor(game) {
		this.game = game;
		this.sent = 0;
		this.busy = false;
	}
	async update() {
		const { game, sent } = this;
		if (this.busy || game.rgtimer % STEP) return;
		this.busy = true;
		try {
			const { _n } = await Codec.post(Main.domain + '/live', { _id: game.id, _from: sent, _part: Recording.write(game.record.slice(sent, game.recordIndex)) }, AbortSignal.timeout(PATIENCE));
			// Le serveur ne suit pas cette partie : inutile d'insister
			if (_n === null) return;
			this.sent = _n;
		} catch { }
		this.busy = false;
	}
}
