import test from 'node:test';
import assert from 'node:assert/strict';
import { credentials, id, period, pagination } from '../../src/utils/validation.js';
import { carInput } from '../../src/modules/cars/cars.validation.js';
import { readConfig } from '../../src/config/env.js';

test('регистрация нормализует email и отвергает назначение роли', () => {
  assert.equal(credentials({ name: ' Анна ', email: ' USER@EXAMPLE.COM ', password: 'password123' }, true).email, 'user@example.com');
  assert.throws(() => credentials({ name: 'Анна', email: 'a@b.kz', password: 'password123', role: 'admin' }, true), { status: 400 });
  for (const password of ['short', 12345678, 'a'.repeat(129)]) assert.throws(() => credentials({ email: 'a@b.kz', password }), { status: 400 });
});
test('ID и пагинация отвергают SQL-инъекции, массивы и дроби', () => {
  for (const value of ['1 OR 1=1', '-1', '1.2', '0', '2147483648', ['1']]) assert.throws(() => id(value), { status: 400 });
  assert.deepEqual(pagination({}), { limit: 20, offset: 0 });
  assert.throws(() => pagination({ limit: '101' }), { status: 400 });
  assert.throws(() => pagination({ extra: '1' }), { status: 400 });
});
test('даты проверяются по календарю, длительность — в сутках', () => {
  assert.equal(period('2040-02-28', '2040-03-01', { future: false }), 2);
  for (const pair of [['2041-02-29', '2041-03-02'], ['2040-02-30', '2040-03-02'], ['2040-03-01', '2040-03-01'], ['2040-01-01', '2042-01-01'], ['2001-01-01', '2001-01-02']]) assert.throws(() => period(...pair), { status: 400 });
});
test('автомобиль: PATCH не бывает пустым, цена имеет до двух знаков', () => {
  for (const body of [{}, { dailyRate: '100' }, { dailyRate: 1.001 }, { dailyRate: 0 }, { status: 'rented' }, { ownerId: 1 }, { year: 1800 }]) assert.throws(() => carInput(body, true), { status: 400 });
  assert.deepEqual(carInput({ dailyRate: 100.25 }, true), { dailyRate: 100.25 });
});
test('конфигурация отвергает секрет из образца', () => {
  assert.throws(() => readConfig({ DATABASE_URL: 'postgres://localhost/test', JWT_SECRET: 'REPLACE_WITH_RANDOM_SECRET_AT_LEAST_32_CHARACTERS' }));
});
