import { readFile } from 'node:fs/promises';
import { createPool, transaction } from '../src/config/database.js';
export async function migrate(pool) {
  const sql = await readFile(new URL('./sql/001_initial.sql', import.meta.url), 'utf8');
  await transaction(pool, async client => {
    await client.query('SELECT pg_advisory_xact_lock(140014)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    if (!(await client.query('SELECT 1 FROM schema_migrations WHERE version=1')).rowCount) {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(version) VALUES(1)');
    }
  });
}
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const pool = createPool(process.env.DATABASE_URL);
  try { if (!process.env.DATABASE_URL) throw new Error('Укажите DATABASE_URL'); await migrate(pool); console.log('Миграция применена'); }
  catch (e) { console.error('Миграция не выполнена:', e.code || e.message); process.exitCode = 1; }
  finally { await pool.end(); }
}
