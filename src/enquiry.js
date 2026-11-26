'use strict';

const crypto = require('node:crypto');

const MAX_EMAIL_LENGTH = 254;
const MAX_ORGANIZATION_LENGTH = 120;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseKey(name, value) {
  if (!value) return null;
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32 || key.toString('base64').replace(/=+$/, '') !== value.replace(/=+$/, '')) {
    throw new Error(`${name} must be a base64-encoded 32-byte key`);
  }
  return key;
}

function getPolicy(env = process.env) {
  const enabled = env.ENQUIRY_COLLECTION_ENABLED === 'true' && env.PRIVACY_NOTICE_APPROVED === 'true';
  if (!enabled) return { enabled: false, reason: 'collection_disabled' };

  const required = [
    'PUBLIC_SITE_ORIGIN', 'DATABASE_URL', 'ENQUIRY_NOTICE_VERSION_EN',
    'ENQUIRY_NOTICE_VERSION_TR', 'ENQUIRY_LEGAL_BASIS_POLICY_VERSION',
    'ENQUIRY_RETENTION_DAYS', 'ENQUIRY_RETENTION_POLICY_VERSION',
    'ENQUIRY_PRIVACY_NOTICE_URL_EN', 'ENQUIRY_PRIVACY_NOTICE_URL_TR',
    'ENQUIRY_NOTICE_HMAC_KEY_V1'
  ];
  if (required.some((key) => !env[key])) return { enabled: false, reason: 'configuration_incomplete' };

  let retentionDays;
  try { retentionDays = Number(env.ENQUIRY_RETENTION_DAYS); } catch (_) { retentionDays = NaN; }
  if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
    return { enabled: false, reason: 'configuration_incomplete' };
  }

  try {
    const encryptionKey = parseKey('ENQUIRY_ENCRYPTION_KEY_V1', env.ENQUIRY_ENCRYPTION_KEY_V1);
    const lookupKey = parseKey('ENQUIRY_LOOKUP_HMAC_KEY_V1', env.ENQUIRY_LOOKUP_HMAC_KEY_V1);
    const idempotencyKey = parseKey('ENQUIRY_IDEMPOTENCY_HMAC_KEY_V1', env.ENQUIRY_IDEMPOTENCY_HMAC_KEY_V1);
    const rateLimitKey = parseKey('ENQUIRY_RATE_HMAC_KEY_V1', env.ENQUIRY_RATE_HMAC_KEY_V1);
    const noticeKey = parseKey('ENQUIRY_NOTICE_HMAC_KEY_V1', env.ENQUIRY_NOTICE_HMAC_KEY_V1);
    if (![encryptionKey, lookupKey, idempotencyKey, rateLimitKey, noticeKey].every(Boolean)) {
      return { enabled: false, reason: 'configuration_incomplete' };
    }
    const siteOrigin = new URL(env.PUBLIC_SITE_ORIGIN).origin;
    if (siteOrigin !== env.PUBLIC_SITE_ORIGIN || !['https:', 'http:'].includes(new URL(siteOrigin).protocol)) {
      return { enabled: false, reason: 'configuration_incomplete' };
    }
    if (env.NODE_ENV === 'production' && !siteOrigin.startsWith('https://')) {
      return { enabled: false, reason: 'configuration_incomplete' };
    }
    const noticeUrls = { en: env.ENQUIRY_PRIVACY_NOTICE_URL_EN, tr: env.ENQUIRY_PRIVACY_NOTICE_URL_TR };
    if (Object.values(noticeUrls).some((url) => !url.startsWith('/') || url.startsWith('//') || /[?#]/.test(url))) {
      return { enabled: false, reason: 'configuration_incomplete' };
    }
    return {
      enabled: true,
      siteOrigin,
      databaseUrl: env.DATABASE_URL,
      noticeUrls,
      noticeVersions: { en: env.ENQUIRY_NOTICE_VERSION_EN, tr: env.ENQUIRY_NOTICE_VERSION_TR },
      legalBasisPolicyVersion: env.ENQUIRY_LEGAL_BASIS_POLICY_VERSION,
      retentionDays,
      retentionPolicyVersion: env.ENQUIRY_RETENTION_POLICY_VERSION,
      encryptionKey,
      lookupKey,
      idempotencyKey,
      rateLimitKey,
      noticeKey
    };
  } catch (_) {
    return { enabled: false, reason: 'configuration_incomplete' };
  }
}

function validateSubmission(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false };
  const allowed = new Set(['email', 'organization', 'locale', 'website', 'noticeReceipt']);
  if (Object.keys(body).some((key) => !allowed.has(key))) return { ok: false };
  if (typeof body.website === 'string' && body.website.trim()) return { ok: true, bot: true };
  if (body.website !== undefined && typeof body.website !== 'string') return { ok: false };

  if (typeof body.email !== 'string' || body.email.length > MAX_EMAIL_LENGTH) return { ok: false };
  const email = body.email.normalize('NFKC').trim().toLowerCase();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email)) return { ok: false };
  if (!['en', 'tr'].includes(body.locale)) return { ok: false };
  if (typeof body.noticeReceipt !== 'string' || body.noticeReceipt.length > 512) return { ok: false };

  let organization = '';
  if (body.organization !== undefined && body.organization !== null) {
    if (typeof body.organization !== 'string') return { ok: false };
    organization = body.organization.normalize('NFKC').trim();
    if (organization.length > MAX_ORGANIZATION_LENGTH || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(organization)) return { ok: false };
  }
  return { ok: true, bot: false, value: { email, organization, locale: body.locale } };
}

function encryptPayload(payload, key) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Envelope: format-version byte | 12-byte nonce | 16-byte auth tag | ciphertext.
  return Buffer.concat([Buffer.from([1]), iv, tag, ciphertext]);
}

function hmac(value, key) {
  return crypto.createHmac('sha256', key).update(value, 'utf8').digest();
}

function createNoticeReceipt(policy, locale, issuedAt = Date.now()) {
  if (!['en', 'tr'].includes(locale)) throw new Error('Unsupported notice locale');
  const payload = Buffer.from(JSON.stringify({
    locale,
    version: policy.noticeVersions[locale],
    issuedAt
  })).toString('base64url');
  const signature = hmac(payload, policy.noticeKey).toString('base64url');
  return `${payload}.${signature}`;
}

function verifyNoticeReceipt(receipt, policy, expectedLocale, now = Date.now()) {
  if (typeof receipt !== 'string' || receipt.length > 512) return null;
  const [payload, suppliedSignature, extra] = receipt.split('.');
  if (!payload || !suppliedSignature || extra !== undefined) return null;
  const expectedSignature = hmac(payload, policy.noticeKey);
  let actualSignature;
  try { actualSignature = Buffer.from(suppliedSignature, 'base64url'); } catch (_) { return null; }
  if (actualSignature.length !== expectedSignature.length || !crypto.timingSafeEqual(actualSignature, expectedSignature)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (value.locale !== expectedLocale || value.version !== policy.noticeVersions[expectedLocale]) return null;
    if (!Number.isSafeInteger(value.issuedAt) || value.issuedAt > now || now - value.issuedAt > 30 * 60 * 1000) return null;
    return { locale: value.locale, version: value.version, issuedAt: value.issuedAt };
  } catch (_) {
    return null;
  }
}

function isValidIdempotencyKey(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

module.exports = { getPolicy, validateSubmission, encryptPayload, hmac, createNoticeReceipt, verifyNoticeReceipt, isValidIdempotencyKey };
