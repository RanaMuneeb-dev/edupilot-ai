import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

describe('Phase 2 Auth API', () => {
  let mongod: MongoMemoryServer;
  const app = createApp();
  let authToken = '';
  let resetToken = '';

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  });

  after(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('GET /api/health returns healthy', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, 'healthy');
  });

  it('POST /api/auth/register creates user and returns JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Muneeb Student',
      email: 'muneeb@university.edu',
      password: 'Password123',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'muneeb@university.edu');
    assert.equal(res.body.user.passwordHash, undefined);
    authToken = res.body.token;
  });

  it('POST /api/auth/register rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Muneeb Dup',
      email: 'muneeb@university.edu',
      password: 'Password123',
    });
    assert.equal(res.status, 409);
  });

  it('GET /api/auth/me blocks unauthenticated requests', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('GET /api/auth/me returns current user with valid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.fullName, 'Muneeb Student');
  });

  it('POST /api/auth/login authenticates valid credentials and rejects wrong password', async () => {
    const bad = await request(app).post('/api/auth/login').send({
      email: 'muneeb@university.edu',
      password: 'WrongPassword1',
    });
    assert.equal(bad.status, 401);

    const ok = await request(app).post('/api/auth/login').send({
      email: 'muneeb@university.edu',
      password: 'Password123',
    });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.token);
  });

  it('POST /api/auth/forgot-password & reset-password updates password', async () => {
    const forgot = await request(app).post('/api/auth/forgot-password').send({
      email: 'muneeb@university.edu',
    });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.devResetToken);
    resetToken = forgot.body.devResetToken;

    const reset = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      password: 'NewPassword456',
    });
    assert.equal(reset.status, 200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'muneeb@university.edu',
      password: 'NewPassword456',
    });
    assert.equal(loginNew.status, 200);
  });
});
