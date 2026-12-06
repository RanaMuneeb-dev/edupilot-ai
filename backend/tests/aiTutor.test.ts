import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { StudyDocument } from '../src/models/StudyDocument.js';
import { DocumentChunk } from '../src/models/DocumentChunk.js';
import { retrieveRelevantChunks } from '../src/services/ai/ragService.js';
import { env } from '../src/config/env.js';

describe('Phase 4 AI Tutor & RAG API', () => {
  let mongod: MongoMemoryServer;
  const app = createApp();
  let userToken = '';
  let userId = '';
  let docId = '';
  const origProvider = env.aiProvider;
  const origKey = env.aiApiKey;
  const origBaseUrl = env.aiBaseUrl;

  before(async () => {
    env.aiProvider = 'gemini';
    env.aiApiKey = '';
    env.aiBaseUrl = '';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'RAG Tester',
      email: 'rag@uni.edu',
      password: 'Password123',
    });
    userToken = reg.body.token;
    userId = reg.body.user.id;

    const doc = await StudyDocument.create({
      userId,
      title: 'Algorithms Notes',
      originalFileName: 'algo.pdf',
      storedFileName: 'algo.pdf',
      filePath: 'uploads/algo.pdf',
      fileSize: 1024,
      mimeType: 'application/pdf',
      subject: 'Algorithms',
      pageCount: 3,
      status: 'ready',
      extractedTopics: ['Breadth First Search', 'Dijkstra'],
      chunkCount: 2,
    });
    docId = doc._id.toString();

    await DocumentChunk.insertMany([
      {
        userId,
        documentId: doc._id,
        chunkIndex: 0,
        pageNumber: 2,
        content: 'Breadth First Search explores neighbors level by level using a FIFO queue.',
        tokenEstimate: 15,
      },
      {
        userId,
        documentId: doc._id,
        chunkIndex: 1,
        pageNumber: 3,
        content: 'Dijkstra algorithm finds shortest paths in weighted graphs with non-negative edges.',
        tokenEstimate: 15,
      },
    ]);
  });

  after(async () => {
    env.aiProvider = origProvider;
    env.aiApiKey = origKey;
    env.aiBaseUrl = origBaseUrl;
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('retrieves exact matching chunk and preserves page number', async () => {
    const chunks = await retrieveRelevantChunks({
      userId,
      query: 'How does Breadth First Search work?',
      documentId: docId,
      topK: 3,
    });

    assert.ok(chunks.length >= 1);
    assert.equal(chunks[0].pageNumber, 2);
    assert.ok(chunks[0].content.includes('FIFO queue'));
  });

  it('GET /api/ai/status reports configuration honestly', async () => {
    const res = await request(app)
      .get('/api/ai/status')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.configured, 'boolean');
    assert.ok(res.body.setupInstructions);
  });

  it('POST /api/ai/chat returns clear 503 configuration error when AI_API_KEY is missing', async () => {
    const res = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        documentId: docId,
        message: 'Explain Breadth First Search',
        action: 'ask',
      });

    assert.equal(res.status, 503);
    assert.equal(res.body.code, 'AI_NOT_CONFIGURED');
  });
});
