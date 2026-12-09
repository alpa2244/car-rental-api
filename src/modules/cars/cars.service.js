import { requireRow } from '../../utils/errors.js';
const select = `SELECT c.*, json_build_object('id',ct.id,'name',ct.name) AS category FROM cars c JOIN categories ct ON ct.id=c.category_id`;
const columns = { categoryId: 'category_id', brand: 'brand', model: 'model', plateNumber: 'plate_number', year: 'year', dailyRate: 'daily_rate', status: 'status' };
export function carsService(pool) {
  return {
    async list({ limit, offset, categoryId }) {
      return (await pool.query(`${select} WHERE ($3::int IS NULL OR c.category_id=$3) ORDER BY c.id LIMIT $1 OFFSET $2`, [limit, offset, categoryId || null])).rows;
    },
    get: async (id) => requireRow(await pool.query(`${select} WHERE c.id=$1`, [id]), 'Автомобиль не найден'),
    async create(data) {
      const keys = Object.keys(data), values = Object.values(data);
      return (await pool.query(`INSERT INTO cars(${keys.map(k => columns[k]).join(',')}) VALUES(${keys.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, values)).rows[0];
    },
    async update(id, data) {
      const keys = Object.keys(data), values = Object.values(data);
      return requireRow(await pool.query(`UPDATE cars SET ${keys.map((k, i) => `${columns[k]}=$${i + 1}`).join(',')} WHERE id=$${keys.length + 1} RETURNING *`, [...values, id]), 'Автомобиль не найден');
    },
    async remove(id) { requireRow(await pool.query('DELETE FROM cars WHERE id=$1 RETURNING id', [id]), 'Автомобиль не найден'); }
  };
}
