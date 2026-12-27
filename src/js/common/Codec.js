// Échanges avec le serveur : JSON en POST, et WebSocket pour le tournoi
import { host, onReset } from '../flash/system.js';

// Réponse attendue par un écran déjà quitté : ignorée
let screens = 0;
onReset(() => screens++);

export const Codec = {
	displayError(e) {
		console.error(e);
	},
	getData(name) {
		const el = globalThis.document?.getElementById(name);
		return el ? JSON.parse(el.textContent) : null;
	},
	async post(url, data, signal) {
		const r = await fetch(url, {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json', 'X-Snake': '1' },
			body: JSON.stringify(data ?? {}),
			signal,
		});
		const rep = await r.json();
		if (!r.ok) throw new Error(rep?.error || 'erreur ' + r.status);
		if (rep?._rewards) host.call('_rewards', rep._rewards);
		return rep;
	},
	// Dernière demande d'un écran, pour savoir quand son contenu est là
	waiting: null,
	load(url, data, run) {
		return Codec.waiting = Codec.receive(url, data, run);
	},
	async receive(url, data, run) {
		const mine = screens;
		let rep;
		try {
			rep = await Codec.post(url, data);
		} catch (e) {
			if (mine === screens) Codec.displayError(e);
			return;
		}
		if (mine === screens) run(rep);
	},
	connect(url, command, receive) {
		const ws = new WebSocket(new URL(url, location.href).href.replace(/^http/, 'ws'));
		ws.onopen = () => ws.send(JSON.stringify(command));
		ws.onmessage = e => receive(JSON.parse(e.data));
		return ws;
	},
	send(ws, url, command) {
		if (ws.readyState === 1) ws.send(JSON.stringify(command));
	},
};
