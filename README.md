# FinbridgeAI Türkiye site

Bilingual English/Türkçe SME cash-flow website and browser-only 13-week illustrative planner. The project serves the existing static site from a Node.js 22 server and includes a same-origin enquiry API that is **disabled by default**.

## Local development

Use Node.js 22 and npm 10.9.9. Run `npm ci`, `npm test`, then `npm start`; the site listens on port 3000 by default. The environment names are listed in `.env.example`, which intentionally contains no values. Do not put real secrets in `.env.example` or commit `.env` files.

The API provides `GET /_app/healthz`, `GET /api/enquiries/status`, and `POST /api/enquiries`. The enquiry route accepts only email, optional organization, locale, honeypot and a server-signed notice receipt. The route requires an exact configured origin, UUID idempotency key, current signed notice receipt, approved policy versions, five separate 32-byte keys and external PostgreSQL settings. It remains closed unless `ENQUIRY_COLLECTION_ENABLED=true` and `PRIVACY_NOTICE_APPROVED=true` are explicitly set.

The API encrypts the contact payload with versioned application-side AES-256-GCM and uses separate keyed HMACs. This is not a managed-KMS envelope-encryption integration. No SMTP, enquiry review console, shared production rate limiter, KMS integration, PostgreSQL provider, or legal approval is configured. Do not enable collection until counsel/security, database, key custody/rotation, staff access, deletion/retention, provider location/transfer and trusted edge-rate-limit controls are approved and verified. The 13-week estimator remains entirely in-browser.

## PostgreSQL

`migrations/001_enquiries.sql` is a narrow migration for the first enquiry-only slice. Apply it only to a selected PostgreSQL service after review. Provision separate migration, API-insert, staff and retention roles outside the migration. Do not use the platform-managed MySQL database for this schema. The migration does not itself establish KVKK compliance or operational deletion/backup controls.

## Contact

`finbridgeai@finbridgeai.global`
