import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';

// Keep the in-memory MongoDB binary (~600 MB, downloaded once) in server/node_modules/.cache
// no matter which folder the server is started from.
process.env.MONGOMS_DOWNLOAD_DIR ??= fileURLToPath(new URL('../../node_modules/.cache/mongodb-memory-server', import.meta.url));

let memoryServer = null;

/**
 * Connects to MONGODB_URI. If none is set, starts an in-memory MongoDB so the
 * app runs out of the box (data resets on restart). Returns true when in-memory.
 */
export async function connectDB() {
  let uri = process.env.MONGODB_URI;
  let inMemory = false;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('smartcampus');
    inMemory = true;
  }
  await mongoose.connect(uri);
  console.log(`MongoDB connected ${inMemory ? '(in-memory, demo mode)' : ''}`);
  return inMemory;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
