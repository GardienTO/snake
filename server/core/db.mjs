// PostgreSQL : requêtes en $1, $2… et transactions
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { DATABASE_URL } from '../config.mjs';

const { INT8, NUMERIC, DATE } = pg.types.builtins;
pg.types.setTypeParser(INT8, Number);
pg.types.setTypeParser(NUMERIC, Number);
pg.types.setTypeParser(DATE, v => v);

let pool = null;

export function openDb(other = null) {
	pool = other ?? new pg.Pool({ connectionString: DATABASE_URL, max: 20, connectionTimeoutMillis: 10000, application_name: 'snake' });
	pool.on('error', e => console.error('Snake : PostgreSQL :', e.message));
}
export const closeDb = () => pool.end();

const helpers = client => ({
	all: async (sql, ...p) => (await client().query(sql, p)).rows,
	one: async (sql, ...p) => (await client().query(sql, p)).rows[0] ?? null,
	val: async (sql, ...p) => Object.values((await client().query(sql, p)).rows[0] ?? {})[0] ?? null,
	exec: async (sql, ...p) => (await client().query(sql, p)).rowCount,
});
export const db = helpers(() => pool);

export async function transaction(f, tries = 2) {
	const c = await pool.connect();
	let broken;
	try {
		await c.query('BEGIN');
		const r = await f(helpers(() => c));
		await c.query('COMMIT');
		return r;
	} catch (e) {
		await c.query('ROLLBACK').catch(x => broken = x);
		// Deux demandes qui s'attendent l'une l'autre : PostgreSQL en annule une, à refaire
		if (e.code !== '40P01' || !tries) throw e;
	} finally {
		c.release(broken);
	}
	return transaction(f, tries - 1);
}

const schema = fs.readFileSync(path.join(import.meta.dirname, '../schema.sql'), 'utf8').replaceAll('\r', '');
const hash = crypto.createHash('sha256').update(schema).digest('hex');

export async function migrate() {
	await pool.query(schema);
	await db.exec('INSERT INTO schema_sync (id, hash) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET hash = $1, at = now()', hash);
}
export async function schemaUpToDate() {
	try {
		return await db.val('SELECT hash FROM schema_sync WHERE id = 1') === hash;
	} catch (e) {
		if (e.code === '42P01') return false;
		throw e;
	}
}
