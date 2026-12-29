import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { resolveSqlPort, resolveSqlSsl } from './connectionConfig.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = (): Pool => {
  if (!global._postgresPool) {
    const port = resolveSqlPort(process.env['SQL_PORT']);
    const ssl = resolveSqlSsl(process.env['SQL_SSL'], process.env['SQL_SSL_CA']);

    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      port,
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      ssl,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
