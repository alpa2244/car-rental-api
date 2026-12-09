export function readConfig(env = process.env) {
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Некорректный PORT');
  if (!env.DATABASE_URL) throw new Error('Укажите DATABASE_URL в .env');
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || env.JWT_SECRET.startsWith('REPLACE_')) {
    throw new Error('JWT_SECRET должен содержать случайный секрет длиной не менее 32 символов');
  }
  const expiresIn = env.JWT_EXPIRES_IN || '1h';
  if (!/^\d+[smhd]$/.test(expiresIn)) throw new Error('JWT_EXPIRES_IN: например, 30m или 1h');
  return { port, databaseUrl: env.DATABASE_URL, jwtSecret: env.JWT_SECRET, expiresIn };
}
