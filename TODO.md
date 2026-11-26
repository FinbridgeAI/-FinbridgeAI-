# FinbridgeAI Türkiye website

## Delivered in preview
- [x] Bilingual English and Turkish routes with language switch and browser-language preference.
- [x] SME-centered messaging, the Türkiye-led colorful palette over warm backgrounds, responsive design and existing supplied photos.
- [x] Browser-only illustrative 13-week planner; inputs are not sent or saved and no credit/approval/loan claims are made.
- [x] Static SEO/route files for `/` and `/tr/`.
- [x] Visible bilingual `mailto:finbridgeai@finbridgeai.global` contact link.
- [x] Same-origin Node API source, static asset serving, health/status routes, validation, origin check, bot honeypot, idempotency, generic responses, no PII logging, AES-GCM payload envelope and purpose-separated HMAC helpers.
- [x] Synthetic unit tests for validation, disabled policy, key/HMAC/envelope behavior.
- [x] Form client is wired to `/api/enquiries`; it remains disabled in the current static preview because the API reports collection closed.

## Still gated / not live
- [x] User explicitly approved enabling the one-way WebDev server capability with database off and no production collection; enabled it and configured `npm start` on the existing Preview port. Health/status route smoke checks pass.
- [ ] Choose external PostgreSQL provider/region and provision a restricted API role and TLS; do not substitute the platform's MySQL database for PostgreSQL.
- [ ] Configure an approved KMS/encryption-key custody and rotation process, separate keyed HMAC material, database backup/restore and deletion operations through protected secrets; never commit values.
- [ ] Implement and verify a shared/edge or durable database rate limiter and trusted-proxy client address handling; the current process-local limiter is not production-grade across instances.
- [ ] Obtain Türkiye-qualified counsel/security approval for the actual Turkish notice and English equivalent, controller details, legal basis, retention duration/policy, location/transfers, processor terms, operational owner and staff review path. The current closed-service message is not a privacy notice.
- [ ] Keep `ENQUIRY_COLLECTION_ENABLED=false` and `PRIVACY_NOTICE_APPROVED=false` until every required item above is resolved and staging is approved. No customer enquiries should be collected in the meantime.
- [ ] Do not email submission content until email provider, sender identity and notification flow are chosen; no admin review endpoint exists yet.
- [ ] Do not connect Paraşüt, bank accounts or lender decisioning in this slice.
- [ ] Add route-level tests for origin rejection, disabled response, rate limiting, idempotency, encrypted insert, response redaction and browser non-transmission of estimator inputs.
- [ ] Confirm production host/domain/DNS separately; no Hostinger/DNS deployment has occurred.

## GitHub and release
- [x] User-requested website/API source was pushed to the existing public `FinbridgeAI/-FinbridgeAI-` repository, branch `main`; the prior README-only history was preserved.
- [x] Confirmed the repository tree contains the bilingual HTML, API server, PostgreSQL migration and test suite; a source scan found no secret patterns.
- [x] The project remains Manus-managed. The managed GitHub switch creates a new private repository and cannot adopt this public repo; publishing source to the public repo does not switch the canonical repository or host the running website.
- [ ] Do not claim production deployment or real enquiry activation until infrastructure, notices, database, key custody, shared rate control, operational access and user approval are independently verified.
