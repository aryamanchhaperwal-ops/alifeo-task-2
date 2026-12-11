import mongoose from 'mongoose';
import { env } from './env';

let memoryReplSet: { getUri: () => string; stop: () => Promise<unknown> } | null = null;

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  let uri = env.MONGODB_URI;

  if (env.USE_IN_MEMORY_DB) {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    const replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' }
    });
    memoryReplSet = replSet;
    uri = replSet.getUri();
    console.info('[DB] Started in-memory MongoDB Replica Set for local development/testing.');
  }

  await mongoose.connect(uri, {
    autoIndex: true
  });

  console.info('[DB] Connected to MongoDB.');
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryReplSet) {
    await memoryReplSet.stop();
    memoryReplSet = null;
  }
}
