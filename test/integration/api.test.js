import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import jwt from 'jsonwebtoken';
import { createPool } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';
import { migrate } from '../../scrips/migrate.js';

let pool, server, base, admin, user, other, categoryId, carId, rentalId;
const config = { jwtSecret: 'test-only-secret-'.repeat(4), expiresIn: '1h' };
async function request(path, { method = 'GET', body, token, raw } = {}) {
  const response = await fetch(base + path, { method, headers: { ...(body !== undefined || raw !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
}
before(async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || process.env.TEST_ALLOW_RESET !== 'yes' || !/test/i.test(new URL(url).pathname)) throw new Error('Нужна отдельная БД с test в имени и TEST_ALLOW_RESET=yes');
  pool = createPool(url);
  await migrate(pool);
  await migrate(pool); // Повторная миграция не должна пересоздавать схему.
  await pool.query('TRUNCATE rentals,cars,categories,users RESTART IDENTITY');
  server = createApp(pool, config).listen(0, '127.0.0.1');
  await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); if (pool) await pool.end(); });

test('полный сценарий API на PostgreSQL', async t => {
  await t.test('регистрация: user, хеш пароля, уникальность и запрет admin', async () => {
    for (const email of ['admin@test.kz', 'user@test.kz', 'other@test.kz']) {
      const r = await request('/auth/register', { method: 'POST', body: { name: 'Тест', email, password: 'Test-password-123' } });
      assert.equal(r.status, 201); assert.equal(r.body.data.role, 'user'); assert.equal(r.body.data.password_hash, undefined);
    }
    const stored = (await pool.query("SELECT password_hash FROM users WHERE email='user@test.kz'")).rows[0];
    assert(stored.password_hash.startsWith('scrypt-v1$'));
    assert.equal((await request('/auth/register', { method: 'POST', body: { name: 'X', email: 'user@test.kz', password: 'Test-password-123' } })).status, 409);
    assert.equal((await request('/auth/register', { method: 'POST', body: { name: 'X', email: 'new@test.kz', password: 'Test-password-123', role: 'admin' } })).status, 400);
    // Подготовка администратора только в тестовой БД; публичного endpoint для этого нет.
    await pool.query("UPDATE users SET role='admin' WHERE email='admin@test.kz'");
  });
  await t.test('login: корректный, неверный пароль и отсутствующий аккаунт', async () => {
    const login = async email => (await request('/auth/login', { method: 'POST', body: { email, password: 'Test-password-123' } })).body.data.accessToken;
    admin = await login('admin@test.kz'); user = await login('user@test.kz'); other = await login('other@test.kz');
    for (const email of ['user@test.kz', 'missing@test.kz']) assert.equal((await request('/auth/login', { method: 'POST', body: { email, password: 'wrong-password' } })).status, 401);
    assert.equal((await request('/auth/me', { token: user })).body.data.email, 'user@test.kz');
    for (const token of [undefined, 'invalid', jwt.sign({}, config.jwtSecret, { subject: '2', issuer: 'car-rental-api', audience: 'car-rental-client', expiresIn: -1 })]) assert.equal((await request('/auth/me', { token })).status, 401);
  });
  await t.test('категории: чтение публично, создание только admin', async () => {
    const body = { name: 'Эконом' };
    assert.equal((await request('/categories', { method: 'POST', body })).status, 401);
    assert.equal((await request('/categories', { method: 'POST', body, token: user })).status, 403);
    const r = await request('/categories', { method: 'POST', body, token: admin }); assert.equal(r.status, 201); categoryId = r.body.data.id;
    assert.equal((await request(`/categories/${categoryId}`)).status, 200);
    assert.equal((await request('/categories')).body.data.length, 1);
  });
  await t.test('полный CRUD автомобиля и связанные данные', async () => {
    const body = { categoryId, brand: 'Toyota', model: 'Camry', plateNumber: 'TEST001', year: 2024, dailyRate: 100.25 };
    assert.equal((await request('/cars', { method: 'POST', body, token: user })).status, 403);
    const r = await request('/cars', { method: 'POST', body, token: admin }); assert.equal(r.status, 201); carId = r.body.data.id;
    assert.equal((await request('/cars', { method: 'POST', body, token: admin })).status, 409);
    assert.equal((await request(`/cars/${carId}`)).body.data.category.name, 'Эконом');
    assert.equal((await request(`/cars?categoryId=${categoryId}&limit=1`)).body.data.length, 1);
    assert.equal((await request(`/cars/${carId}`, { method: 'PATCH', body: { model: 'Camry 70' }, token: admin })).body.data.model, 'Camry 70');
    const extra = await request('/cars', { method: 'POST', body: { ...body, plateNumber: 'DELETE001' }, token: admin });
    assert.equal((await request(`/cars/${extra.body.data.id}`, { method: 'DELETE', token: admin })).status, 204);
    assert.equal((await request(`/cars/${extra.body.data.id}`)).status, 404);
  });
  await t.test('аренда: цена, владелец, пересечения и конкуренция', async () => {
    const body = { carId, startDate: '2040-01-01', endDate: '2040-01-04' };
    assert.equal((await request('/rentals', { method: 'POST', body: { ...body, userId: 1 }, token: user })).status, 400);
    const results = await Promise.all([1, 2].map(() => request('/rentals', { method: 'POST', body, token: user })));
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
    const rental = results.find(r => r.status === 201).body.data; rentalId = rental.id;
    assert.equal(rental.total_price, '300.75'); assert.equal(rental.user_id, 2);
    assert.equal((await request(`/rentals/${rentalId}`, { token: other })).status, 403);
    assert.equal((await request('/rentals', { token: other })).body.data.length, 0);
    const related = (await request(`/rentals/${rentalId}`, { token: admin })).body.data;
    assert.equal(related.client.email, 'user@test.kz'); assert.equal(related.car.brand, 'Toyota');
    assert(!JSON.stringify(related).includes('password'));
    assert.equal((await request('/rentals', { method: 'POST', body: { ...body, startDate: '2040-01-03', endDate: '2040-01-05' }, token: other })).status, 409);
    assert.equal((await request('/rentals', { method: 'POST', body: { ...body, startDate: '2040-01-04', endDate: '2040-01-05' }, token: other })).status, 201);
    assert.equal((await request(`/cars/${carId}`, { method: 'DELETE', token: admin })).status, 409);
  });
  await t.test('статусы договора, отмена и обслуживание', async () => {
    const change = (token, status) => request(`/rentals/${rentalId}`, { method: 'PATCH', token, body: { status } });
    assert.equal((await change(other, 'cancelled')).status, 403);
    assert.equal((await change(user, 'completed')).status, 403);
    assert.equal((await change(admin, 'completed')).status, 409);
    assert.equal((await change(user, 'cancelled')).status, 200);
    assert.equal((await change(user, 'cancelled')).status, 409);
    await pool.query("UPDATE rentals SET start_date='2001-01-01', end_date='2001-01-04',status='active' WHERE id=$1", [rentalId]);
    assert.equal((await change(admin, 'completed')).status, 200);
    assert.equal((await request(`/cars/${carId}`, { method: 'PATCH', body: { status: 'maintenance' }, token: admin })).status, 200);
    assert.equal((await request('/rentals', { method: 'POST', body: { carId, startDate: '2041-01-01', endDate: '2041-01-02' }, token: user })).status, 409);
  });
  await t.test('негативные запросы и отсутствие утечки ошибок', async () => {
    assert.equal((await request('/unknown')).status, 404);
    assert.equal((await request('/cars/1%20OR%201=1')).status, 400);
    assert.equal((await request('/cars/999999')).status, 404);
    assert.equal((await request('/cars?limit=0')).status, 400);
    assert.equal((await request('/cars/1', { method: 'PATCH', body: {}, token: admin })).status, 400);
    const badJson = await request('/auth/login', { method: 'POST', raw: '{' }); assert.equal(badJson.status, 400); assert(!JSON.stringify(badJson.body).includes('stack'));
    assert.equal((await request('/cars', { method: 'POST', body: { categoryId: 999999, brand: 'X', model: 'Y', plateNumber: 'BAD', year: 2024, dailyRate: 100 }, token: admin })).status, 409);
    const noJson = await fetch(base + '/auth/login', { method: 'POST', body: 'text' }); assert.equal(noJson.status, 415);
    const fakePool = { query: async () => { throw Object.assign(new Error('secret DB details'), { code: 'ECONNREFUSED' }); } };
    const errorServer = createApp(fakePool, config).listen(0, '127.0.0.1'); await once(errorServer, 'listening');
    try { const r = await fetch(`http://127.0.0.1:${errorServer.address().port}/api/cars`); assert.equal(r.status, 500); assert(!JSON.stringify(await r.json()).includes('secret')); }
    finally { await new Promise(resolve => errorServer.close(resolve)); }
  });
});
