const assert = require('node:assert/strict');
const { after, beforeEach, test } = require('node:test');
const request = require('supertest');
const { createApp } = require('../app');

const forwarded = [];
let upstreamResponse = { ok: true };
const app = createApp({
  n8nWebhookUrl: 'https://n8n.example.com/webhook/feedback-intake',
  n8nWebhookToken: 'test-secret-with-more-than-thirty-two-characters',
  frontendOrigin: 'https://feedback.example.com',
  fetchImpl: async (url, options) => {
    forwarded.push({ url: String(url), options });
    return upstreamResponse;
  },
});

beforeEach(() => {
  forwarded.length = 0;
  upstreamResponse = { ok: true };
});

after(() => {
  forwarded.length = 0;
});

test('health endpoint responds without revealing configuration', async () => {
  const response = await request(app).get('/healthz').expect(200);
  assert.deepEqual(response.body, { status: 'ok' });
});

test('serves the built feedback form from the same origin as the API', async () => {
  const response = await request(app).get('/').expect(200);
  assert.match(response.headers['content-type'], /text\/html/);
  assert.match(response.text, /feedback-form/);
});

test('rejects weak webhook tokens and non-production webhook URLs at startup', () => {
  assert.throws(
    () => createApp({
      n8nWebhookUrl: 'https://n8n.example.com/webhook/feedback-intake',
      n8nWebhookToken: 'too-short',
      frontendOrigin: 'https://feedback.example.com',
    }),
    /at least 32 characters/,
  );
  assert.throws(
    () => createApp({
      n8nWebhookUrl: 'https://n8n.example.com/webhook-test/feedback-intake',
      n8nWebhookToken: 'test-secret-with-more-than-thirty-two-characters',
      frontendOrigin: 'https://feedback.example.com',
    }),
    /production webhook URL/,
  );
});

test('accepts feedback, redacts common PII, and forwards the shared token', async () => {
  const submissionId = 'c0a80101-0001-4000-8000-000000000001';
  const response = await request(app)
    .post('/api/feedback')
    .set('Origin', 'https://feedback.example.com')
    .set('Idempotency-Key', submissionId)
    .send({
      subject: 'Contact person@example.com',
      message: 'Please contact me at person@example.com or 555-123-4567.',
      contactEmail: 'person@example.com',
    })
    .expect(202);

  assert.equal(response.body.submissionId, submissionId);
  assert.equal(forwarded.length, 1);
  assert.equal(forwarded[0].options.headers['X-Feedback-Token'], 'test-secret-with-more-than-thirty-two-characters');
  assert.deepEqual(JSON.parse(forwarded[0].options.body), {
    submissionId,
    subject: 'Contact [REDACTED_EMAIL]',
    feedback: 'Please contact me at [REDACTED_EMAIL] or [REDACTED_PHONE].',
    contactEmail: 'person@example.com',
  });
});

test('accepts feedback without an optional contact email', async () => {
  const response = await request(app)
    .post('/api/feedback')
    .send({ message: 'A sufficiently long feedback message.' })
    .expect(202);

  assert.equal(response.body.accepted, true);
  assert.equal(JSON.parse(forwarded[0].options.body).contactEmail, '');
});

test('rejects invalid origin and invalid input without calling n8n', async () => {
  await request(app)
    .post('/api/feedback')
    .set('Origin', 'https://attacker.example')
    .send({ message: 'This is a sufficiently long feedback message.' })
    .expect(403);
  await request(app)
    .post('/api/feedback')
    .send({ message: 'short' })
    .expect(400);
  await request(app)
    .post('/api/feedback')
    .send({ message: 'A sufficiently long feedback message.', contactEmail: 'not-an-email' })
    .expect(400);
  assert.equal(forwarded.length, 0);
});

test('returns a retryable error when n8n rejects the webhook request', async () => {
  upstreamResponse = { ok: false, status: 401 };
  await request(app)
    .post('/api/feedback')
    .send({ message: 'A sufficiently long feedback message.' })
    .expect(502);
  assert.equal(forwarded.length, 1);
  upstreamResponse = { ok: true };
});
