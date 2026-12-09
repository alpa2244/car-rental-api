import { HttpError } from './errors.js';

export const fail = (message) => { throw new HttpError(400, message); };
export function object(value, allowed, required = allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Ожидается JSON-объект');
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`Неизвестное поле: ${key}`);
  for (const key of required) if (value[key] === undefined) fail(`Обязательное поле: ${key}`);
  return value;
}
export function text(value, name, min = 1, max = 100) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail(`Некорректное поле ${name}`);
  return value.trim();
}
export function integer(value, name, min = 1, max = 2147483647) {
  if (!Number.isInteger(value) || value < min || value > max) fail(`Некорректное поле ${name}`);
  return value;
}
export function id(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) fail('ID должен быть положительным целым числом');
  return integer(Number(value), 'id');
}
export function choice(value, name, choices) {
  if (!choices.includes(value)) fail(`Поле ${name}: допустимы ${choices.join(', ')}`);
  return value;
}
export function date(value, name) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(`${name}: формат YYYY-MM-DD`);
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value || value < '2000-01-01' || value > '2100-12-31') fail(`Некорректная дата ${name}`);
  return value;
}
export function period(start, end, { future = true } = {}) {
  date(start, 'startDate'); date(end, 'endDate');
  if (end <= start) fail('endDate должна быть позже startDate');
  if (future && start < new Date().toISOString().slice(0, 10)) fail('Начало аренды не может быть в прошлом (UTC)');
  const days = (Date.parse(end) - Date.parse(start)) / 86400000;
  if (days > 365) fail('Максимальная длительность аренды — 365 суток');
  return days;
}
export function pagination(query, allowed = []) {
  object(query, ['limit', 'offset', ...allowed], []);
  const parse = (value, fallback, name, min, max) => {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) fail(`Некорректный ${name}`);
    return integer(Number(value), name, min, max);
  };
  return { limit: parse(query.limit, 20, 'limit', 1, 100), offset: parse(query.offset, 0, 'offset', 0, 1000000) };
}
export function credentials(body, register = false) {
  object(body, register ? ['name', 'email', 'password'] : ['email', 'password']);
  const email = text(body.email, 'email', 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Некорректный email');
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) fail('Пароль: от 8 до 128 символов');
  return { email, password: body.password, ...(register ? { name: text(body.name, 'name') } : {}) };
}
