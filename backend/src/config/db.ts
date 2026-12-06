import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServerInstance: { stop: () => Promise<boolean | void>; getUri: () => string } | null = null;

function ensureSrvDnsServers(uri: string): void {
  if (!uri.startsWith('mongodb+srv://')) return;
  const currentServers = dns.getServers();
  const hasOnlyLoopback =
    currentServers.length === 0 ||
    currentServers.every((server) => server === '127.0.0.1' || server === '::1');
  if (hasOnlyLoopback) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  let uri = env.mongodbUri;

  if (env.useMemoryDb && env.nodeEnv !== 'production') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    memoryServerInstance = mongod;
    uri = mongod.getUri();
    console.log('[DB] Started in-memory MongoDB instance for local development/testing.');
  }

  ensureSrvDnsServers(uri);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });

  console.log(`[DB] Connected to MongoDB (${env.useMemoryDb ? 'in-memory' : 'configured URI'})`);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
}
