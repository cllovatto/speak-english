/**
 * Entry point: configuration, database, migrations, server.
 */

import { loadConfig } from './config.ts';
import { migrate, openDatabase } from './db.ts';
import { createServer } from './server.ts';

const config = loadConfig();
const db = openDatabase(config.dbPath);
const { applied } = migrate(db);
if (applied.length > 0) console.info(`applied migrations: ${applied.join(', ')}`);

const server = createServer({ config, db });
console.info(`speak-english on ${server.url.href} (database ${config.dbPath})`);
if (!config.production) console.info('development PINs: student 1111, teacher 2222');

const stop = (): void => {
  void server.stop();
  db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
