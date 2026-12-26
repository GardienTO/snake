// Échanges avec le serveur : JSON en POST, et WebSocket pour le tournoi
import { host } from '../flash/system.js';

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
	async load(url, data, run) {
		let rep;
		try {
			rep = await Codec.post(url, data);
		} catch (e) {
			Codec.displayError(e);
			return;
		}
		run(rep);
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
