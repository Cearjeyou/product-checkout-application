import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';

const ENV_FILE = join(__dirname, '../.env');
const SQL_FOLDERS = ['migrations', 'seed'].map((folder) =>
  join(__dirname, '../../database', folder),
);

async function run(database: string | undefined, statements: string[]) {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database,
  });

  await dataSource.initialize();

  try {
    for (const statement of statements) {
      await dataSource.query(statement);
    }
  } finally {
    await dataSource.destroy();
  }
}

function readSqlFiles(): string[] {
  return SQL_FOLDERS.flatMap((folder) =>
    readdirSync(folder)
      .filter((file) => file.endsWith('.sql'))
      .sort()
      .map((file) => readFileSync(join(folder, file), 'utf8')),
  );
}

export default async function createTestDatabase(): Promise<void> {
  if (existsSync(ENV_FILE)) {
    process.loadEnvFile(ENV_FILE);
  }

  const testDatabase = `${process.env.DB_NAME}_test`;

  await run(process.env.DB_NAME, [
    `DROP DATABASE IF EXISTS "${testDatabase}" WITH (FORCE)`,
    `CREATE DATABASE "${testDatabase}"`,
  ]);
  await run(testDatabase, readSqlFiles());

  process.env.DB_NAME = testDatabase;
}
