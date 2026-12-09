import { createPool } from '../src/config/database.js';
import { credentials } from '../src/utils/validation.js';
import { hashPassword } from '../src/utils/password.js';
const pool = createPool(process.env.DATABASE_URL);
try {
  if (!process.env.DATABASE_URL) throw new Error('Укажите DATABASE_URL');
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.startsWith('REPLACE_')) throw new Error('Задайте ADMIN_PASSWORD');
  const data = credentials({ email: process.env.ADMIN_EMAIL, name: process.env.ADMIN_NAME, password: process.env.ADMIN_PASSWORD }, true);
  await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'admin')", [data.name, data.email, await hashPassword(data.password)]);
  console.log('Администратор создан');
} catch (e) { console.error('Администратор не создан:', e.code || e.message); process.exitCode = 1; }
finally { await pool.end(); }
