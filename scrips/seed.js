import { createPool, transaction } from '../src/config/database.js';
const pool = createPool(process.env.DATABASE_URL);
try {
  if (!process.env.DATABASE_URL) throw new Error('Укажите DATABASE_URL');
  await transaction(pool, async client => {
    for (const name of ['Эконом', 'Комфорт', 'Внедорожник']) await client.query('INSERT INTO categories(name) VALUES($1) ON CONFLICT(name) DO NOTHING', [name]);
    for (const [category, brand, model, plate, rate] of [['Эконом', 'Hyundai', 'Accent', '001ABC02', 15000], ['Комфорт', 'Toyota', 'Camry', '002ABC02', 25000], ['Внедорожник', 'Kia', 'Sportage', '003ABC02', 30000]]) {
      await client.query(`INSERT INTO cars(category_id,brand,model,plate_number,year,daily_rate) SELECT id,$2,$3,$4,2024,$5 FROM categories WHERE name=$1 ON CONFLICT(plate_number) DO NOTHING`, [category, brand, model, plate, rate]);
    }
  });
  console.log('Добавлены 3 категории и 3 автомобиля (без дублирования)');
} catch (e) { console.error('Ошибка seed:', e.code || e.message); process.exitCode = 1; }
finally { await pool.end(); }
