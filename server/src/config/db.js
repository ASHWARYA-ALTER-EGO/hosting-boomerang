import mongoose from 'mongoose';

export async function connectDb(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  return mongoose.connection;
}

/**
 * Makes the database's indexes match the schemas, including dropping old ones.
 *
 * Mongoose creates missing indexes by itself but never removes a stale one.
 * Events used to be unique on eventId alone; now they are unique per hook. On
 * a database that already holds the old index, two visitors sending the same
 * event id would still collide until it is dropped, and this is what drops it.
 */
export async function syncAllIndexes() {
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).syncIndexes()));
}

export async function disconnectDb() {
  await mongoose.connection.close();
}

export function dbState() {
  // 0 disconnected, 1 connected, 2 connecting, 3 disconnecting
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] ?? 'unknown';
}
