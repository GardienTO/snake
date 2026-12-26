// Serveur HTTP, WebSocket et tâches régulières, sur une base déjà ouverte
import http from 'node:http';
import cookieParser from 'cookie-parser';
import { WebSocketServer } from 'ws';
import { BASE, HOST, ORIGIN, PORT, WSS_PORT } from './config.mjs';
import { createApp, playerOf } from './app.mjs';
import { HttpError } from './core/errors.mjs';
import { limit } from './core/limits.mjs';
import { pruneSessions } from './core/session.mjs';
import { closeReferee, prepareReferee } from './game/referee.mjs';
import { runLottery } from './game/lottery.mjs';
import { loadSettings } from './game/settings.mjs';
import { resume, tick, welcome } from './game/tournament.mjs';

const cookies = cookieParser();
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });

async function openSocket(req, socket, head) {
	socket.on('error', () => { });
	try {
		await new Promise(r => cookies(req, null, r));
		const j = req.url === BASE + 'ws' && req.headers.origin === ORIGIN && await playerOf(req);
		if (!j) return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
		limit({ path: '/ws', player: j });
		wss.handleUpgrade(req, socket, head, ws => {
			ws.alive = true;
			ws.on('pong', () => ws.alive = true);
			welcome(ws, j.id);
		});
	} catch (e) {
		if (!(e instanceof HttpError)) console.error('Snake : WebSocket :', e.message);
		socket.destroy();
	}
}

// Une liaison coupée sans prévenir (réseau perdu) garderait la place d'une autre
function checkSockets() {
	for (const ws of wss.clients) {
		if (!ws.alive) ws.terminate();
		else {
			ws.alive = false;
			ws.ping();
		}
	}
}

const listen = (server, port) => new Promise((ok, ko) => {
	server.on('upgrade', openSocket);
	server.once('error', ko);
	server.listen(port, HOST, ok);
});

export async function startServer() {
	await loadSettings();
	await resume();
	await runLottery();
	const servers = [http.createServer(createApp())];
	servers[0].keepAliveTimeout = 65000;
	await listen(servers[0], PORT);
	if (WSS_PORT !== PORT) {
		servers.push(http.createServer((req, res) => res.writeHead(426).end()));
		await listen(servers[1], WSS_PORT);
	}
	prepareReferee();
	const attempt = f => () => f().catch(e => console.error('Snake : tâche :', e));
	const tasks = [setInterval(checkSockets, 30000), setInterval(attempt(tick), 1000), setInterval(attempt(runLottery), 60000), setInterval(attempt(pruneSessions), 3600000)];
	return {
		async close() {
			tasks.forEach(clearInterval);
			closeReferee();
			for (const c of wss.clients) c.terminate();
			setTimeout(() => servers.forEach(s => s.closeAllConnections()), 8000).unref();
			await Promise.all(servers.map(s => new Promise(r => {
				s.close(r);
				s.closeIdleConnections();
			})));
		},
	};
}
