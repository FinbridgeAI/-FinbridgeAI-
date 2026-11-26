'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const { Pool } = require('pg');
const { getPolicy, validateSubmission, encryptPayload, hmac, createNoticeReceipt, verifyNoticeReceipt, isValidIdempotencyKey } = require('./src/enquiry');

const app = express();
const publicDir = path.join(__dirname, 'public');
const port = Number(process.env.PORT || 3000);
const policy = getPolicy();
const rateBuckets = new Map();
let pool;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.get('/_app/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));
app.get('/api/enquiries/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const accepting = Boolean(policy.enabled && process.env.ENQUIRY_COLLECTION_ENABLED === 'true' && process.env.PRIVACY_NOTICE_APPROVED === 'true');
  const locale = req.query.locale === 'tr' ? 'tr' : 'en';
  res.status(200).json({
    accepting,
    privacyNoticeUrl: accepting ? policy.noticeUrls[locale] : null,
    noticeReceipt: accepting ? createNoticeReceipt(policy, locale) : null
  });
});

app.use('/api/enquiries', express.json({ limit: '4kb', strict: true, type: 'application/json' }));

function rateLimited(req, key) {
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || current.startedAt < now - 15 * 60 * 1000) {
    if (rateBuckets.size >= 5000) {
      for (const [bucketKey, value] of rateBuckets) {
        if (value.startedAt < now - 15 * 60 * 1000) rateBuckets.delete(bucketKey);
      }
      if (rateBuckets.size >= 5000) return true;
    }
    rateBuckets.set(key, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > 5;
}

function getPool() {
  if (!pool) pool = new Pool({ connectionString: policy.databaseUrl, max: 5, connectionTimeoutMillis: 3000, idleTimeoutMillis: 10000 });
  return pool;
}

app.post('/api/enquiries', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!policy.enabled || process.env.ENQUIRY_COLLECTION_ENABLED !== 'true' || process.env.PRIVACY_NOTICE_APPROVED !== 'true') {
    return res.status(503).json({ status: 'not_accepting', contact: 'finbridgeai@finbridgeai.global' });
  }
  if (!req.is('application/json')) return res.status(415).json({ status: 'invalid_request' });
  if (req.get('origin') !== policy.siteOrigin) return res.status(403).json({ status: 'invalid_request' });
  const validated = validateSubmission(req.body);
  if (!validated.ok) return res.status(400).json({ status: 'invalid_request' });
  // Quietly discard bot submissions without revealing the honeypot result.
  if (validated.bot) return res.status(202).json({ status: 'received' });
  const noticeReceipt = verifyNoticeReceipt(req.body.noticeReceipt, policy, validated.value.locale);
  if (!noticeReceipt) return res.status(400).json({ status: 'invalid_request' });
  const idempotencyHeader = req.get('idempotency-key');
  if (!isValidIdempotencyKey(idempotencyHeader)) return res.status(400).json({ status: 'invalid_request' });

  // This process-local limit is defense-in-depth only. Production must also use a verified
  // shared/edge limit because container instances and reverse-proxy client IPs can differ.
  const address = String(req.socket.remoteAddress || 'unknown').slice(0, 64);
  const rateSubject = hmac(address, policy.rateLimitKey).toString('hex');
  if (rateLimited(req, rateSubject)) return res.status(429).json({ status: 'try_later' });

  const { email, organization, locale } = validated.value;
  const idempotencyDigest = hmac(idempotencyHeader.toLowerCase(), policy.idempotencyKey);
  const emailDigest = hmac(email, policy.lookupKey);
  const encrypted = encryptPayload({ email, organization }, policy.encryptionKey);
  const now = new Date();
  const retentionDue = new Date(now.getTime() + policy.retentionDays * 86400000);
  const noticeVersion = noticeReceipt.version;
  const noticePresentedAt = new Date(noticeReceipt.issuedAt);

  try {
    await getPool().query(
      `INSERT INTO app_enquiry.enquiries
       (contact_payload_ciphertext, encryption_key_version, email_lookup_hmac, hmac_key_version,
        idempotency_key_hmac, idempotency_hmac_key_version, category, locale,
        legal_basis_policy_version, privacy_notice_version, notice_presented_at,
        retention_due_at, retention_policy_version)
       VALUES ($1, 1, $2, 1, $3, 1, 'cash_flow', $4, $5, $6, $7, $8, $9)
       ON CONFLICT (idempotency_key_hmac) DO NOTHING`,
      [encrypted, emailDigest, idempotencyDigest, locale, policy.legalBasisPolicyVersion,
        noticeVersion, noticePresentedAt, retentionDue, policy.retentionPolicyVersion]
    );
    return res.status(202).json({ status: 'received' });
  } catch (_error) {
    // Do not log request payloads, addresses, database errors or credentials.
    return res.status(503).json({ status: 'temporarily_unavailable', contact: 'finbridgeai@finbridgeai.global' });
  }
});

app.use(express.static(publicDir, { extensions: ['html'], index: 'index.html', dotfiles: 'deny', fallthrough: true, maxAge: '5m' }));
app.use('/api', (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error && error.type === 'entity.too.large' ? 413 : 400;
  return res.status(status).json({ status: 'invalid_request' });
});
app.use((req, res) => {
  if (req.path === '/tr') return res.redirect(308, '/tr/');
  return res.status(404).type('text/plain').send('Not found');
});

const server = app.listen(port, '0.0.0.0', () => console.log(`FinbridgeAI web server listening on ${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      if (pool) await pool.end().catch(() => {});
      process.exit(0);
    });
  });
}
