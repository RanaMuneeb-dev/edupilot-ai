import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';

function makeValidPdf(text: string): Buffer {
  const ops = `BT /F1 12 Tf 50 740 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
  const pdf = [
    '%PDF-1.4',
    '1 0 obj',
    '<< /Type /Catalog /Pages 2 0 R >>',
    'endobj',
    '2 0 obj',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    'endobj',
    '3 0 obj',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    'endobj',
    '4 0 obj',
    `<< /Length ${Buffer.byteLength(ops)} >>`,
    'stream',
    ops,
    'endstream',
    'endobj',
    '5 0 obj',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    'endobj',
    'trailer',
    '<< /Size 6 /Root 1 0 R >>',
    'startxref',
    '0',
    '%%EOF',
  ].join('\n');
  return Buffer.from(pdf, 'utf8');
}

describe('Phase 9 End-to-End Workflow & Cross-User Isolation QA', () => {
  let mongod: MongoMemoryServer;
  const app = createApp();
  let studentAToken = '';
  let studentBToken = '';
  let docId = '';
  let convId = '';
  let quizId = '';
  let cardId = '';
  let taskId = '';

  const origFetch = globalThis.fetch;
  const origAiKey = env.aiApiKey;
  const origAiProvider = env.aiProvider;
  const origAiBaseUrl = env.aiBaseUrl;

  before(async () => {
    env.aiProvider = 'gemini';
    env.aiBaseUrl = '';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const a = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Student',
      email: 'alice@uni.edu',
      password: 'Password123',
    });
    studentAToken = a.body.token;

    const b = await request(app).post('/api/auth/register').send({
      fullName: 'Bob Intruder',
      email: 'bob@uni.edu',
      password: 'Password123',
    });
    studentBToken = b.body.token;
  });

  after(async () => {
    globalThis.fetch = origFetch;
    env.aiApiKey = origAiKey;
    env.aiProvider = origAiProvider;
    env.aiBaseUrl = origAiBaseUrl;
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('completes full student learning loop with AI mock & prevents cross-user access', async () => {
    // 1. Upload PDF as Alice
    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${studentAToken}`)
      .field('title', 'Trees Lecture')
      .field('subject', 'Data Structures')
      .attach('file', makeValidPdf('Binary Trees use nodes with at most two children'), 'trees.pdf');
    assert.equal(uploadRes.status, 201);
    docId = uploadRes.body.document._id;

    // 2. Enable mock Gemini API response for AI Tutor & Quiz generation
    env.aiApiKey = 'test_mock_key_for_e2e';
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      const bodyStr = String(init?.body || '');
      const isQuiz = bodyStr.includes('assessment generator');
      const payloadText = isQuiz
        ? JSON.stringify({
            title: 'Binary Trees Check',
            questions: [
              {
                questionText: 'How many children can a binary tree node have at most?',
                type: 'mcq',
                topic: 'Binary Trees',
                difficulty: 'easy',
                options: ['1', '2', '3', '4'],
                correctAnswer: '2',
                explanation: 'Each node has at most two children.',
                sourcePage: 1,
                sourceExcerpt: 'Binary Trees use nodes with at most two children',
              },
              {
                questionText: 'What is a leaf node?',
                type: 'mcq',
                topic: 'Binary Trees',
                difficulty: 'easy',
                options: ['Root', 'Node with no children', 'Parent', 'Edge'],
                correctAnswer: 'Node with no children',
                explanation: 'Leaves have zero children.',
                sourcePage: 99, // Hallucinated page number -> must be stripped by validator!
              },
            ],
          })
        : JSON.stringify({
            answer: 'A binary tree node has at most two children (Page 1).',
            groundingType: 'document',
            citedPages: [1, 999], // 999 is hallucinated -> must be stripped!
          });

      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: payloadText }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    // 3. AI Tutor chat verifies real page 1 cited & hallucinated page 999 stripped
    const chatRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        documentId: docId,
        message: 'How many children can a binary tree node have?',
        action: 'ask',
      });
    assert.equal(chatRes.status, 200);
    convId = chatRes.body.conversation._id;
    assert.equal(chatRes.body.assistantMessage.groundingType, 'document');
    assert.ok(chatRes.body.assistantMessage.sources.every((s: { pageNumber: number }) => s.pageNumber === 1));

    // 4. Generate quiz & verify hallucinated page 99 was stripped
    const genQuiz = await request(app)
      .post('/api/quizzes/generate')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        documentId: docId,
        subject: 'Data Structures',
        topic: 'Binary Trees',
        difficulty: 'easy',
        questionCount: 2,
        questionType: 'mcq',
      });
    assert.equal(genQuiz.status, 201);
    quizId = genQuiz.body.quiz._id;
    assert.equal(genQuiz.body.quiz.questions[0].sourcePage, 1);
    assert.equal(genQuiz.body.quiz.questions[1].sourcePage, undefined);

    // 5. Submit quiz (1/2 = 50% -> Guided Practice)
    const submitRes = await request(app)
      .post(`/api/quizzes/${quizId}/submit`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        answers: [
          { questionIndex: 0, answer: '2' },
          { questionIndex: 1, answer: 'Root' },
        ],
        timeTakenSeconds: 40,
      });
    assert.equal(submitRes.status, 201);
    assert.equal(submitRes.body.attempt.percentage, 50);

    // 6. Create flashcard & study task
    const fcRes = await request(app)
      .post('/api/flashcards')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ front: 'Max children?', back: 'At most 2 children', topic: 'Binary Trees', subject: 'Data Structures' });
    assert.equal(fcRes.status, 201);
    cardId = fcRes.body.flashcard._id;

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        title: 'Revise Binary Trees',
        subject: 'Data Structures',
        topic: 'Binary Trees',
        scheduledDate: new Date().toISOString(),
        durationMinutes: 25,
        priority: 'high',
      });
    taskId = taskRes.body.task._id;

    // 7. Cross-user isolation checks: Bob MUST NOT access Alice's resources
    const bDoc = await request(app).get(`/api/documents/${docId}`).set('Authorization', `Bearer ${studentBToken}`);
    assert.equal(bDoc.status, 404);
    const bConv = await request(app).get(`/api/ai/conversations/${convId}`).set('Authorization', `Bearer ${studentBToken}`);
    assert.equal(bConv.status, 404);
    const bQuiz = await request(app).get(`/api/quizzes/${quizId}`).set('Authorization', `Bearer ${studentBToken}`);
    assert.equal(bQuiz.status, 404);
    const bCard = await request(app).patch(`/api/flashcards/${cardId}`).set('Authorization', `Bearer ${studentBToken}`).send({ reviewResult: 'known' });
    assert.equal(bCard.status, 404);
    const bTask = await request(app).delete(`/api/tasks/${taskId}`).set('Authorization', `Bearer ${studentBToken}`);
    assert.equal(bTask.status, 404);

    // 8. Notifications & Analytics reflect Alice's real progress
    const notifRes = await request(app).get('/api/learning/notifications').set('Authorization', `Bearer ${studentAToken}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.notifications.length >= 1);

    const analyticsRes = await request(app).get('/api/analytics/overview?range=7d').set('Authorization', `Bearer ${studentAToken}`);
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.body.summary.quizzesCompleted, 1);
    assert.equal(analyticsRes.body.summary.overallMastery, 50);

    // Clean up uploaded PDF
    const delDoc = await request(app).delete(`/api/documents/${docId}`).set('Authorization', `Bearer ${studentAToken}`);
    assert.equal(delDoc.status, 200);
  });
});
