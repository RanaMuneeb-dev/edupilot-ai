import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

describe('Phase 8 Analytics & Profile API', () => {
  let mongod: MongoMemoryServer;
  const app = createApp();
  let userToken = '';

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Analytics Student',
      email: 'analytics@uni.edu',
      password: 'Password123',
    });
    userToken = reg.body.token;
  });

  after(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('returns analytics overview, performance, and activity filtered by range', async () => {
    const overview = await request(app)
      .get('/api/analytics/overview?range=7d')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(overview.status, 200);
    assert.equal(overview.body.range, '7d');

    const perf = await request(app)
      .get('/api/analytics/performance?range=30d')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(perf.status, 200);
    assert.ok(Array.isArray(perf.body.performanceTrend));

    const act = await request(app)
      .get('/api/analytics/activity?range=all')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(act.status, 200);
    assert.ok(Array.isArray(act.body.sessions));
  });

  it('updates profile, changes password, and deletes account with password confirmation', async () => {
    const updateRes = await request(app)
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        university: 'Tech University',
        program: 'BS Computer Science',
        semester: 'Semester 6',
        preferences: { dailyStudyGoalMinutes: 90 },
      });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.user.university, 'Tech University');

    const pwRes = await request(app)
      .patch('/api/profile/password')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        currentPassword: 'Password123',
        newPassword: 'UpdatedPass789',
      });
    assert.equal(pwRes.status, 200);

    const badDel = await request(app)
      .delete('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ password: 'WrongPassword' });
    assert.equal(badDel.status, 400);

    const delRes = await request(app)
      .delete('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ password: 'UpdatedPass789' });
    assert.equal(delRes.status, 200);

    const meAfter = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(meAfter.status, 401);
  });
});
