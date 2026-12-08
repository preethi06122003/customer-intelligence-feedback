const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { randomUUID } = require('node:crypto');
const path = require('node:path');

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const CONTACT_EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const PHONE_PATTERN = /\+?\d[\d(). -]{7,}\d/g;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function redactPersonalData(text) {
  return text
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(PHONE_PATTERN, '[REDACTED_PHONE]');
}

function createApp({ n8nWebhookUrl, n8nWebhookToken, frontendOrigin, fetchImpl = fetch }) {
  if (!n8nWebhookUrl || typeof n8nWebhookToken !== 'string' || !frontendOrigin) {
    throw new Error('N8N_WEBHOOK_URL, N8N_WEBHOOK_TOKEN, and FRONTEND_ORIGIN are required');
  }
  if (n8nWebhookToken.length < 32) {
    throw new Error('N8N_WEBHOOK_TOKEN must contain at least 32 characters');
  }

  const webhookUrl = new URL(n8nWebhookUrl);
  if (webhookUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(webhookUrl.hostname)) {
    throw new Error('N8N_WEBHOOK_URL must use HTTPS outside localhost');
  }
  if (!webhookUrl.pathname.includes('/webhook/') || webhookUrl.pathname.includes('/webhook-test/')) {
    throw new Error('N8N_WEBHOOK_URL must be an n8n production webhook URL');
  }
  const allowedOrigin = new URL(frontendOrigin);
  if (allowedOrigin.origin !== frontendOrigin) {
    throw new Error('FRONTEND_ORIGIN must be an origin without a path or trailing slash');
  }
  if (allowedOrigin.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(allowedOrigin.hostname)) {
    throw new Error('FRONTEND_ORIGIN must use HTTPS outside localhost');
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin && origin !== allowedOrigin.origin) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }

    if (origin) {
      res.set('Access-Control-Allow-Origin', allowedOrigin.origin);
      res.set('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');
      return res.sendStatus(204);
    }
    return next();
  });
  app.use(express.json({ limit: '8kb' }));

  app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));
  app.post(
    '/api/feedback',
    rateLimit({
      windowMs: 10 * 60 * 1000,
      limit: 10,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Too many submissions. Please try again later.' },
    }),
    async (req, res) => {
      const { message, subject = 'Website feedback', contactEmail = '', website = '' } = req.body ?? {};
      if (typeof website !== 'string' || website.trim()) {
        return res.status(400).json({ error: 'Submission could not be accepted' });
      }
      if (typeof message !== 'string' || message.trim().length < 10 || message.length > 3000) {
        return res.status(400).json({ error: 'Feedback must be between 10 and 3000 characters' });
      }
      if (typeof subject !== 'string' || subject.trim().length > 200) {
        return res.status(400).json({ error: 'Subject must be 200 characters or fewer' });
      }
      if (
        typeof contactEmail !== 'string'
        || contactEmail.trim().length > 254
        || (contactEmail.trim() && !CONTACT_EMAIL_PATTERN.test(contactEmail.trim()))
      ) {
        return res.status(400).json({ error: 'Enter a valid contact email address' });
      }

      const idempotencyKey = req.get('Idempotency-Key');
      if (idempotencyKey && !UUID_PATTERN.test(idempotencyKey)) {
        return res.status(400).json({ error: 'Invalid submission identifier' });
      }
      const submissionId = idempotencyKey || randomUUID();
      const payload = {
        submissionId,
        subject: redactPersonalData(subject.trim().replace(/[\r\n]+/g, ' ') || 'Website feedback'),
        feedback: redactPersonalData(message.trim()).slice(0, 3000),
        contactEmail: contactEmail.trim(),
      };

      try {
        const upstream = await fetchImpl(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Feedback-Token': n8nWebhookToken,
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(10000),
        });
        if (!upstream.ok) {
          console.error(`Feedback webhook returned HTTP ${upstream.status}`);
          return res.status(502).json({ error: 'Feedback could not be accepted. Please try again.' });
        }
      } catch (error) {
        console.error(`Feedback webhook request failed (${error instanceof Error ? error.name : 'unknown error'})`);
        return res.status(502).json({ error: 'Feedback service is temporarily unavailable. Please try again.' });
      }

      return res.status(202).json({ accepted: true, submissionId });
    },
  );

  app.use(express.static(path.join(__dirname, '..', 'frontend', 'dist')));

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
      return res.status(err.type === 'entity.too.large' ? 413 : 400)
        .json({ error: err.type === 'entity.too.large' ? 'Request is too large' : 'Invalid JSON body' });
    }
    console.error(`Unexpected API error (${err instanceof Error ? err.name : 'unknown error'})`);
    return res.status(500).json({ error: 'Unexpected server error' });
  });

  return app;
}

module.exports = { createApp };
