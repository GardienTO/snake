// npm run db:sync : crée ou met à jour les tables, sans rien supprimer
import { closeDb, migrate, openDb } from './core/db.mjs';

openDb();
try {
	await migrate();
	console.log('Snake : base à jour.');
} catch (e) {
	console.error('Snake : schéma impossible à appliquer (DATABASE_URL) :', e.message || e.code);
	process.exitCode = 1;
}
await closeDb();
