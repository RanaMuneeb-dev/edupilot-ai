import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

describe('Phase 7 Flashcards & Study Planner API', () => {
  let mongod: MongoMemoryServer;
  const app = createApp();
  let userToken = '';
  let cardId = '';
  let taskId = '';

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Planner Student',
      email: 'planner@uni.edu',
      password: 'Password123',
    });
    userToken = reg.body.token;
  });

  after(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('creates, reviews (spaced repetition), and deletes flashcards', async () => {
    const createRes = await request(app)
      .post('/api/flashcards')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        front: 'What is the time complexity of binary search?',
        back: 'O(log n)',
        topic: 'Binary Search',
        subject: 'Algorithms',
      });
    assert.equal(createRes.status, 201);
    cardId = createRes.body.flashcard._id;

    const knownRes = await request(app)
      .patch(`/api/flashcards/${cardId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ reviewResult: 'known' });
    assert.equal(knownRes.status, 200);
    assert.equal(knownRes.body.flashcard.status, 'known');
    assert.equal(knownRes.body.flashcard.intervalDays, 1);

    const revRes = await request(app)
      .patch(`/api/flashcards/${cardId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ reviewResult: 'needs_revision' });
    assert.equal(revRes.status, 200);
    assert.equal(revRes.body.flashcard.status, 'needs_revision');
    assert.equal(revRes.body.flashcard.repetitions, 0);

    const delRes = await request(app)
      .delete(`/api/flashcards/${cardId}`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(delRes.status, 200);
  });

  it('creates, updates/completes, and deletes study tasks', async () => {
    const createRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Revise AVL Rotations',
        subject: 'Data Structures',
        topic: 'AVL Trees',
        scheduledDate: new Date().toISOString(),
        durationMinutes: 45,
        priority: 'high',
      });
    assert.equal(createRes.status, 201);
    taskId = createRes.body.task._id;

    const completeRes = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ completed: true });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.task.completed, true);

    const delRes = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(delRes.status, 200);
  });
});
