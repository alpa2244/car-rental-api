import { requireRow } from '../../utils/errors.js';
export function categoriesService(pool) {
  return {
    list: async ({ limit, offset }) => (await pool.query('SELECT * FROM categories ORDER BY id LIMIT $1 OFFSET $2', [limit, offset])).rows,
    get: async (id) => requireRow(await pool.query('SELECT * FROM categories WHERE id=$1', [id]), 'Категория не найдена'),
    create: async (name) => (await pool.query('INSERT INTO categories(name) VALUES($1) RETURNING *', [name])).rows[0]
  };
}
