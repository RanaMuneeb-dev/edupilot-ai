import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { Quiz } from '../src/models/Quiz.js';

describe('Phase 5 & 6 Quiz Submission & Adaptive Mastery Engine', () => {
  let mongod: MongoMemoryServer;
  const app = createApp();
  let userToken = '';
  let userId = '';
  let quizId = '';

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Quiz Student',
      email: 'quiz@uni.edu',
      password: 'Password123',
    });
    userToken = reg.body.token;
    userId = reg.body.user.id;

    const quiz = await Quiz.create({
      userId,
      title: 'Trees & Graphs Assessment',
      subject: 'Data Structures',
      topic: 'Binary Trees',
      difficulty: 'medium',
      questionCount: 4,
      questions: [
        {
          questionText: 'What is the maximum number of children a binary tree node can have?',
          type: 'mcq',
          topic: 'Binary Trees',
          difficulty: 'easy',
          options: ['1', '2', '3', '4'],
          correctAnswer: '2',
          explanation: 'A binary tree node has at most two children (left and right).',
          sourcePage: 1,
        },
        {
          questionText: 'Which traversal visits root before left and right subtrees?',
          type: 'mcq',
          topic: 'Binary Trees',
          difficulty: 'easy',
          options: ['Inorder', 'Preorder', 'Postorder', 'Level order'],
          correctAnswer: 'Preorder',
          explanation: 'Preorder visits root, then left, then right.',
          sourcePage: 2,
        },
        {
          questionText: 'Which data structure does Breadth First Search use?',
          type: 'mcq',
          topic: 'Graph Traversal',
          difficulty: 'medium',
          options: ['Stack', 'Queue', 'Heap', 'Set'],
          correctAnswer: 'Queue',
          explanation: 'BFS explores level by level using a FIFO Queue.',
          sourcePage: 3,
        },
        {
          questionText: 'Explain why DFS uses a stack or recursion.',
          type: 'short_answer',
          topic: 'Graph Traversal',
          difficulty: 'medium',
          correctAnswer: 'backtrack along the deepest unvisited path',
          explanation: 'DFS explores deeply first and backtracks using a stack.',
          sourcePage: 4,
        },
      ],
    });
    quizId = quiz._id.toString();
  });

  after(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('POST /api/quizzes/:id/submit grades answers and initializes TopicMastery', async () => {
    // 100% on Binary Trees (2/2), 50% on Graph Traversal (1/2) -> total 75%
    const res = await request(app)
      .post(`/api/quizzes/${quizId}/submit`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [
          { questionIndex: 0, answer: '2' },
          { questionIndex: 1, answer: 'Preorder' },
          { questionIndex: 2, answer: 'Queue' },
          { questionIndex: 3, answer: 'I am not sure' },
        ],
        timeTakenSeconds: 95,
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.attempt.score, 3);
    assert.equal(res.body.attempt.totalQuestions, 4);
    assert.equal(res.body.attempt.percentage, 75);

    const pathRes = await request(app)
      .get('/api/learning/path')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(pathRes.status, 200);
    assert.equal(pathRes.body.masteries.length, 2);

    const graphMastery = pathRes.body.masteries.find(
      (m: { topic: string }) => m.topic === 'Graph Traversal'
    );
    assert.equal(graphMastery.masteryScore, 50);
    assert.equal(graphMastery.learningLevel, 'Guided Practice');
  });

  it('recomputes mastery with 0.7 * Recent + 0.3 * Previous on subsequent attempt', async () => {
    // Second attempt: 100% on Graph Traversal -> 0.7*100 + 0.3*50 = 85
    const res = await request(app)
      .post(`/api/quizzes/${quizId}/submit`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [
          { questionIndex: 0, answer: '2' },
          { questionIndex: 1, answer: 'Preorder' },
          { questionIndex: 2, answer: 'Queue' },
          { questionIndex: 3, answer: 'Uses a stack to backtrack along the deepest unvisited path' },
        ],
        timeTakenSeconds: 60,
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.attempt.percentage, 100);

    const graphMastery = res.body.updatedMasteries.find(
      (m: { topic: string }) => m.topic === 'Graph Traversal'
    );
    assert.equal(graphMastery.previousMasteryScore, 50);
    assert.equal(graphMastery.masteryScore, 85);
    assert.equal(graphMastery.learningLevel, 'Strong / Revision');
    assert.equal(graphMastery.trend, 'up');
  });
});
