import { HttpError } from '../utils/errors.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = 500, message = 'Внутренняя ошибка сервера';
  if (error instanceof HttpError) { status = error.status; message = error.message; }
  else if (error.type === 'entity.parse.failed') { status = 400; message = 'Некорректный JSON'; }
  else if (error.type === 'entity.too.large') { status = 413; message = 'Слишком большой запрос'; }
  else if (error.code === '23505') { status = 409; message = 'Запись с такими уникальными данными уже существует'; }
  else if (error.code === '23503' || error.code === '23001') { status = 409; message = 'Связанная запись отсутствует или используется'; }
  else if (error.code === '23P01') { status = 409; message = 'Автомобиль уже арендован на указанные даты'; }
  else if (error.code === '23514' || error.code === '22003') { status = 400; message = 'Данные нарушают ограничения базы'; }
  if (status === 500) console.error('Ошибка сервера:', error.code || error.name);
  res.status(status).json({ error: { status, message } });
}
