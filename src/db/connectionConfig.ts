export interface SqlSslOptions {
  rejectUnauthorized: true;
  ca?: string;
}

const DEFAULT_SQL_PORT = 5432;

export function resolveSqlPort(rawPort?: string): number {
  const trimmed = rawPort?.trim();
  if (!trimmed) {
    return DEFAULT_SQL_PORT;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`SQL_PORT tidak valid: "${trimmed}". Gunakan angka port 1-65535.`);
  }
  const port = Number(trimmed);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`SQL_PORT di luar rentang valid (1-65535): ${port}.`);
  }
  return port;
}

export function resolveSqlSsl(rawSsl?: string, rawCa?: string): false | SqlSslOptions {
  const normalizedSsl = rawSsl?.trim().toLowerCase();
  if (!normalizedSsl || normalizedSsl === 'false') {
    return false;
  }
  if (normalizedSsl !== 'true') {
    throw new Error('SQL_SSL harus bernilai "true" atau "false".');
  }

  const normalizedCa = rawCa?.replace(/\\n/g, '\n').trim();
  if (normalizedCa) {
    return {
      rejectUnauthorized: true,
      ca: normalizedCa,
    };
  }

  return {
    rejectUnauthorized: true,
  };
}
