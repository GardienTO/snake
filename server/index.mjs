import fs from 'node:fs';
import path from 'node:path';
import { HOST, PORT, SITE } from './config.mjs';
import { closeDb, openDb, schemaUpToDate } from './core/db.mjs';
import { PUBLIC } from './routes/site.mjs';
import { startServer } from './server.mjs';

process.on('unhandledRejection', e => console.error('Snake : erreur non traitée :', e?.stack || e));

const abort = async msg => {
	console.error('Snake : ' + msg);
	await closeDb().catch(() => { });
	process.exit(1);
};

if (!fs.existsSync(path.join(PUBLIC, 'index.html'))) console.warn('Snake : public/ est vide : lancez « npm run build ».');
openDb();
if (!await schemaUpToDate().catch(e => abort(`base de données inaccessible (DATABASE_URL) : ${e.message || e.code}`))) await abort('la base n\'est pas à jour : lancez « npm run db:sync ».');
const server = await startServer().catch(e => abort(`impossible d'écouter : ${e.code === 'EADDRINUSE' ? 'port déjà utilisé' : e.message}`));
console.log(`Snake : ${SITE} (${HOST}, port ${PORT})`);

let stopping = false;
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => {
	if (stopping) return;
	stopping = true;
	await server.close();
	await closeDb();
	process.exit(0);
});
