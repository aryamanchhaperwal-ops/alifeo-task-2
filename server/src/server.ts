import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/db';
import { env } from './config/env';
import { seedDatabaseIfEmpty } from './seed/seedData';

async function bootstrap() {
  await connectDatabase();

  if (env.SEED_ON_EMPTY && env.NODE_ENV !== 'production') {
    await seedDatabaseIfEmpty();
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.info(`[Server] ALIFEO API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    console.info('[Server] Shutting down gracefully...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
