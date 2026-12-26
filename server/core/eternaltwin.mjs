// Appels à l'API d'Eternaltwin
import { ETERNALTWIN } from '../config.mjs';

export async function request(path, { token, authorization = token && 'Bearer ' + token, body, method = body ? 'POST' : 'GET' } = {}) {
	const r = await fetch(ETERNALTWIN.api + path, {
		method, redirect: 'error', signal: AbortSignal.timeout(8000), body: body && JSON.stringify(body),
		headers: { Accept: 'application/json', ...authorization && { Authorization: authorization }, ...body && { 'Content-Type': 'application/json' } },
	});
	const j = await r.json().catch(() => null);
	if (!r.ok || !j) throw Object.assign(new Error(`${path.split('?')[0]} : réponse ${r.status}`), { response: r.status });
	return j;
}
