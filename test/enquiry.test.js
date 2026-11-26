'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { getPolicy, validateSubmission, encryptPayload, hmac, createNoticeReceipt, verifyNoticeReceipt, isValidIdempotencyKey } = require('../src/enquiry');

const validBody = { email: ' Founder@Example.com ', organization: 'Anatolia Market', locale: 'en', website: '', noticeReceipt: 'synthetic.receipt' };

test('collection is off by default', () => {
  assert.deepEqual(getPolicy({}), { enabled: false, reason: 'collection_disabled' });
});

test('policy remains off until both collection and notice approval are explicitly enabled', () => {
  assert.equal(getPolicy({ ENQUIRY_COLLECTION_ENABLED: 'true' }).enabled, false);
  assert.equal(getPolicy({ PRIVACY_NOTICE_APPROVED: 'true' }).enabled, false);
});

test('an enabled policy requires approved keys, PostgreSQL, retention and safe bilingual notice paths', () => {
  const base = {
    ENQUIRY_COLLECTION_ENABLED: 'true', PRIVACY_NOTICE_APPROVED: 'true',
    PUBLIC_SITE_ORIGIN: 'https://finbridgeai.global', DATABASE_URL: 'postgres://user:pass@db.example.test/app',
    ENQUIRY_NOTICE_VERSION_EN: 'notice-en-v1', ENQUIRY_NOTICE_VERSION_TR: 'notice-tr-v1',
    ENQUIRY_PRIVACY_NOTICE_URL_EN: '/privacy/', ENQUIRY_PRIVACY_NOTICE_URL_TR: '/tr/gizlilik/',
    ENQUIRY_LEGAL_BASIS_POLICY_VERSION: 'basis-v1', ENQUIRY_RETENTION_DAYS: '30',
    ENQUIRY_RETENTION_POLICY_VERSION: 'retention-v1',
    ENQUIRY_ENCRYPTION_KEY_V1: Buffer.alloc(32, 1).toString('base64'),
    ENQUIRY_LOOKUP_HMAC_KEY_V1: Buffer.alloc(32, 2).toString('base64'),
    ENQUIRY_IDEMPOTENCY_HMAC_KEY_V1: Buffer.alloc(32, 3).toString('base64'),
    ENQUIRY_RATE_HMAC_KEY_V1: Buffer.alloc(32, 4).toString('base64'),
    ENQUIRY_NOTICE_HMAC_KEY_V1: Buffer.alloc(32, 5).toString('base64')
  };
  assert.equal(getPolicy(base).enabled, true);
  assert.equal(getPolicy({ ...base, ENQUIRY_PRIVACY_NOTICE_URL_TR: 'https://evil.example' }).enabled, false);
  assert.equal(getPolicy({ ...base, ENQUIRY_RETENTION_DAYS: '0' }).enabled, false);
  assert.equal(getPolicy({ ...base, ENQUIRY_ENCRYPTION_KEY_V1: 'not-a-key' }).enabled, false);
});

test('valid enquiry is normalized and restricted to the small allowlist', () => {
  const result = validateSubmission(validBody);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { email: 'founder@example.com', organization: 'Anatolia Market', locale: 'en' });
  assert.equal(validateSubmission({ ...validBody, bankAccount: '123' }).ok, false);
});

test('invalid email, locale, organization and oversized input are rejected', () => {
  assert.equal(validateSubmission({ ...validBody, email: 'bad' }).ok, false);
  assert.equal(validateSubmission({ ...validBody, locale: 'fr' }).ok, false);
  assert.equal(validateSubmission({ ...validBody, organization: 'x'.repeat(121) }).ok, false);
  assert.equal(validateSubmission({ ...validBody, email: 'x'.repeat(255) + '@example.com' }).ok, false);
});

test('honeypot submission is classified for quiet discard', () => {
  assert.deepEqual(validateSubmission({ ...validBody, website: 'bot' }), { ok: true, bot: true });
});

test('idempotency key must be a UUID', () => {
  assert.equal(isValidIdempotencyKey('96b28dda-5696-4a5c-854c-206e35f303d9'), true);
  assert.equal(isValidIdempotencyKey('nope'), false);
});

test('encryption output contains a versioned nonce/tag envelope and does not expose plaintext', () => {
  const key = crypto.randomBytes(32);
  const plaintext = JSON.stringify({ email: 'founder@example.com' });
  const envelope = encryptPayload({ email: 'founder@example.com' }, key);
  assert.equal(envelope[0], 1);
  assert.ok(envelope.length > 29);
  assert.equal(envelope.includes(Buffer.from(plaintext)), false);
});

test('HMAC output is fixed-size and keyed', () => {
  const keyA = crypto.randomBytes(32);
  const keyB = crypto.randomBytes(32);
  assert.equal(hmac('founder@example.com', keyA).length, 32);
  assert.notDeepEqual(hmac('founder@example.com', keyA), hmac('founder@example.com', keyB));
});

test('privacy notice receipts are signed, locale/version bound and expire after 30 minutes', () => {
  const policy = getPolicy({
    ENQUIRY_COLLECTION_ENABLED: 'true', PRIVACY_NOTICE_APPROVED: 'true',
    PUBLIC_SITE_ORIGIN: 'https://finbridgeai.global', DATABASE_URL: 'postgres://user:pass@db.example.test/app',
    ENQUIRY_NOTICE_VERSION_EN: 'notice-en-v1', ENQUIRY_NOTICE_VERSION_TR: 'notice-tr-v1',
    ENQUIRY_PRIVACY_NOTICE_URL_EN: '/privacy/', ENQUIRY_PRIVACY_NOTICE_URL_TR: '/tr/gizlilik/',
    ENQUIRY_LEGAL_BASIS_POLICY_VERSION: 'basis-v1', ENQUIRY_RETENTION_DAYS: '30',
    ENQUIRY_RETENTION_POLICY_VERSION: 'retention-v1',
    ENQUIRY_ENCRYPTION_KEY_V1: Buffer.alloc(32, 1).toString('base64'),
    ENQUIRY_LOOKUP_HMAC_KEY_V1: Buffer.alloc(32, 2).toString('base64'),
    ENQUIRY_IDEMPOTENCY_HMAC_KEY_V1: Buffer.alloc(32, 3).toString('base64'),
    ENQUIRY_RATE_HMAC_KEY_V1: Buffer.alloc(32, 4).toString('base64'),
    ENQUIRY_NOTICE_HMAC_KEY_V1: Buffer.alloc(32, 5).toString('base64')
  });
  const issuedAt = 1_800_000_000_000;
  const receipt = createNoticeReceipt(policy, 'tr', issuedAt);
  assert.deepEqual(verifyNoticeReceipt(receipt, policy, 'tr', issuedAt + 1000), {
    locale: 'tr', version: 'notice-tr-v1', issuedAt
  });
  assert.equal(verifyNoticeReceipt(receipt, policy, 'en', issuedAt + 1000), null);
  assert.equal(verifyNoticeReceipt(receipt, policy, 'tr', issuedAt + 30 * 60 * 1000 + 1), null);
  assert.equal(verifyNoticeReceipt(`${receipt}x`, policy, 'tr', issuedAt + 1000), null);
});
