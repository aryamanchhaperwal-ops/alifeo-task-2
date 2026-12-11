import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';

let replSet: MongoMemoryReplSet;

export async function setupTestDb() {
  process.env.NODE_ENV = 'test';
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' }
  });
  await mongoose.connect(replSet.getUri());
}

export async function clearTestDb() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function teardownTestDb() {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
  }
}

export function getTestAgent() {
  return request(createApp());
}
