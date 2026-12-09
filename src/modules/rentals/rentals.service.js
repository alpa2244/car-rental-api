import { transaction } from '../../config/database.js';
import { HttpError, requireRow } from '../../utils/errors.js';
const select = `SELECT r.*, json_build_object('id',c.id,'brand',c.brand,'model',c.model,'plate_number',c.plate_number) AS car,
  json_build_object('id',u.id,'name',u.name,'email',u.email) AS client
  FROM rentals r JOIN cars c ON c.id=r.car_id JOIN users u ON u.id=r.user_id`;
function checkOwner(row, user) { if (user.role !== 'admin' && row.user_id !== user.id) throw new HttpError(403, 'Доступ только владельцу или администратору'); }
export function rentalsService(pool) {
  return {
    async list(user, { limit, offset }) {
      return (await pool.query(`${select} WHERE ($1::int IS NULL OR r.user_id=$1) ORDER BY r.id LIMIT $2 OFFSET $3`, [user.role === 'admin' ? null : user.id, limit, offset])).rows;
    },
    async get(id, user) {
      const row = requireRow(await pool.query(`${select} WHERE r.id=$1`, [id]), 'Договор не найден');
      checkOwner(row, user); return row;
    },
    async create(user, { carId, startDate, endDate, days }) {
      return transaction(pool, async client => {
        // Сериализация конкурирующих бронирований одного автомобиля.
        const car = requireRow(await client.query('SELECT * FROM cars WHERE id=$1 FOR UPDATE', [carId]), 'Автомобиль не найден');
        if (car.status !== 'available') throw new HttpError(409, 'Автомобиль на обслуживании');
        const overlap = await client.query("SELECT id FROM rentals WHERE car_id=$1 AND status='active' AND start_date < $3::date AND end_date > $2::date", [carId, startDate, endDate]);
        if (overlap.rowCount) throw new HttpError(409, 'Автомобиль уже арендован на указанные даты');
        return (await client.query(`INSERT INTO rentals(user_id,car_id,start_date,end_date,daily_rate,total_price)
          VALUES($1,$2,$3,$4,$5,$5::numeric*$6::int) RETURNING *`, [user.id, carId, startDate, endDate, car.daily_rate, days])).rows[0];
      });
    },
    async update(id, user, status) {
      return transaction(pool, async client => {
        const row = requireRow(await client.query('SELECT * FROM rentals WHERE id=$1 FOR UPDATE', [id]), 'Договор не найден');
        checkOwner(row, user);
        if (status === 'completed' && user.role !== 'admin') throw new HttpError(403, 'Завершить аренду может только администратор');
        if (row.status !== 'active') throw new HttpError(409, 'Договор уже закрыт');
        if (status === 'completed' && row.end_date > new Date().toISOString().slice(0, 10)) throw new HttpError(409, 'Срок аренды ещё не истёк');
        return (await client.query('UPDATE rentals SET status=$1 WHERE id=$2 RETURNING *', [status, id])).rows[0];
      });
    }
  };
}
