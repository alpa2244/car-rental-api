import { readConfig } from './config/env.js';
import { createPool } from './config/database.js';
import { createApp } from './app.js';
const config = readConfig(), pool = createPool(config.databaseUrl);
try {
  await pool.query('SELECT 1');
  const server = createApp(pool, config).listen(config.port, () => console.log(`API: http://localhost:${config.port}/api/cars`));
  server.on('error', async error => { console.error('Не удалось запустить HTTP-сервер:', error.code); await pool.end(); process.exitCode = 1; });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
    server.close(async () => { await pool.end(); process.exit(0); });
    setTimeout(() => process.exit(1), 10000).unref();
  });
} catch (error) {
  console.error('Ошибка запуска:', error.code || error.message);
  await pool.end(); process.exitCode = 1;
}
