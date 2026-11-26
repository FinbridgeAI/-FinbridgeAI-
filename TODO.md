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
- [ ] Obtain explicit user acknowledgement before enabling the one-way WebDev server capability; then configure the Node Preview server and health route.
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
- [ ] Existing target is `FinbridgeAI/-FinbridgeAI-`, public, branch `main`; the supplied archive contained only a README. Do not push code to this public repo until the owner confirms the exact public payload.
- [ ] GitHub connector access is available, but the current project remains Manus-managed. The managed GitHub switch creates a new private repository and cannot adopt this public repo; a requested public backup push is separate from switching canonical repository.
- [ ] Do not claim the public GitHub push, production deployment or real backend activation until each is independently confirmed and verified.
