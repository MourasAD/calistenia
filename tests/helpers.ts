import initSqlJs from 'sql.js';
import { createMemoryDriver } from '../src/db/memoryDriver';
import { migrate } from '../src/db/schema';
import { Repository } from '../src/db/repository';

export async function freshRepo() {
  const SQL = await initSqlJs();
  const driver = createMemoryDriver(SQL);
  await migrate(driver);
  return { driver, repo: new Repository(driver) };
}
