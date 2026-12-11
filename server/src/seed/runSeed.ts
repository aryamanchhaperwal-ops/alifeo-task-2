import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import { seedDatabaseIfEmpty } from './seedData';

async function main() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo seed script in NODE_ENV=production.');
  }
  await connectDatabase();
  const seeded = await seedDatabaseIfEmpty();
  if (!seeded) {
    console.info('[Seed] Database already contains records; skipping seed.');
  }
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
