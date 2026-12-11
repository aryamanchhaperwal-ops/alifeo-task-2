import mongoose, { ClientSession } from 'mongoose';

/**
 * Executes an operation inside a MongoDB ACID transaction.
 */
export async function runInTransaction<T>(
  work: (session: ClientSession) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
