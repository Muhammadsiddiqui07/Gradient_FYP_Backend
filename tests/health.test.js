import request from 'supertest';
import app from '../index.js';

test('GET / returns server running', async () => {
  const res = await request(app).get('/');
  expect(res.statusCode).toBe(200);
  expect(res.body.success).toBe(true);
});