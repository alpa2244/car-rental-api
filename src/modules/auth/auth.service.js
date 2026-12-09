import jwt from 'jsonwebtoken';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { HttpError } from '../../utils/errors.js';

export function authService(pool, config) {
  // Вычисляется лениво и используется при входе с несуществующим email.
  let dummyHash;
  return {
    async register({ name, email, password }) {
      const hash = await hashPassword(password);
      const result = await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'user') RETURNING id,name,email,role,created_at", [name, email, hash]);
      return result.rows[0];
    },
    async login({ email, password }) {
      const result = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
      const user = result.rows[0];
      dummyHash ||= hashPassword('unavailable-account-dummy-password');
      const valid = await verifyPassword(password, user?.password_hash || await dummyHash);
      if (!user || !valid) throw new HttpError(401, 'Неверный email или пароль');
      const token = jwt.sign({}, config.jwtSecret, { algorithm: 'HS256', subject: String(user.id), expiresIn: config.expiresIn, issuer: 'car-rental-api', audience: 'car-rental-client' });
      return { accessToken: token, tokenType: 'Bearer', expiresIn: config.expiresIn, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
    }
  };
}
