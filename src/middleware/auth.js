import jwt from 'jsonwebtoken';
import { HttpError } from '../utils/errors.js';

export function authMiddleware(pool, config) {
  return async (req, res, next) => {
    const header = req.get('Authorization');
    if (!header || !/^Bearer \S+$/.test(header)) throw new HttpError(401, 'Требуется Bearer JWT');
    let payload;
    try {
      payload = jwt.verify(header.slice(7), config.jwtSecret, { algorithms: ['HS256'], issuer: 'car-rental-api', audience: 'car-rental-client' });
      if (typeof payload.sub !== 'string' || !/^[1-9]\d*$/.test(payload.sub)) throw new Error();
    } catch { throw new HttpError(401, 'Недействительный или просроченный JWT'); }
    const result = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [payload.sub]);
    if (!result.rows[0]) throw new HttpError(401, 'Пользователь не найден');
    req.user = result.rows[0];
    next();
  };
}
export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) throw new HttpError(403, 'Недостаточно прав');
    next();
  };
}
