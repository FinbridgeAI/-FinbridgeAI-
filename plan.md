# FinbridgeAI Türkiye website and enquiry backend

## Product scope

Continue the existing bilingual English/Türkçe SME cash-flow site. Preserve “Türkiye” terminology, the red-led colorful palette over warm tinted backgrounds, existing photos, accessible responsive layout, and the browser-only illustrative 13-week runway estimator. Add the user-provided contact address `finbridgeai@finbridgeai.global` as a visible `mailto:` link in both languages.

Implement the first backend slice for pilot enquiries only. Do not add bank feeds, Paraşüt OAuth/webhooks, lending decisions, account creation, or finance-data storage. The runway calculator remains browser-only and must not transmit its inputs.

## Implementation approach

The existing app is plain static HTML, CSS and JavaScript in `public/`. Evolve it into a Node.js 22 application serving those assets and a same-origin `POST /api/enquiries`. Accept only business email, optional organization and locale. Enforce a strict schema and body limit, exact configured origin, honeypot, idempotency key, generic responses and no personal-value logging. The client sends no estimator inputs. Provide `GET /api/enquiries/status` and an unauthenticated health endpoint. Persist only to the reviewed PostgreSQL `app_enquiry.enquiries` schema using a restricted role; encrypt the contact payload before insertion with versioned AES-256-GCM material outside PostgreSQL and derive separate keyed HMACs for email lookup, idempotency, notice-receipt signing and the process-local rate-limit subject. This is application-layer encryption with external key material, not a KMS-backed envelope-encryption implementation.

The implemented in-process rate limiter is only defense-in-depth. It is not shared across instances and may see a reverse proxy address rather than a visitor address. Production collection therefore requires a verified shared/edge limiter or durable database limiter and a documented trusted-proxy configuration. The server fails closed unless collection and notice approval are explicitly enabled and required DB, origin, key and counsel-approved notice/legal-basis/retention settings exist. The controller must publish and verify the actual Turkish notice and English equivalent before setting the approval flag. The current notice text is a closed-service message, not a privacy notice. Keep collection off by default; no submission email, admin dashboard, analytics, browser persistence or third-party processing is introduced.

## Data and deployment boundaries

The project schema is PostgreSQL; the platform managed DB is MySQL-compatible. Do not silently substitute MySQL or execute the PostgreSQL migration there. Use a user-selected external managed PostgreSQL service and a restricted runtime DB role. Do not request, invent or commit database or crypto secrets. Use protected input only after providers, region, runtime and data-flow choices are agreed.

Enabling WebDev's server capability is one-way. Do not enable it or publish a container until the user has acknowledged that change. Do not enable real enquiry collection until Türkiye-qualified counsel/security reviewers approve notice copy/translation, controller details, legal basis, retention, data location/transfers, processor terms, operational review access and deletion. Use synthetic data for all non-production verification. Hostinger/DNS is a separate future launch step.

The supplied GitHub ZIP contained only a README. The project remains Manus-managed. The managed switch creates a new private repository and cannot adopt the supplied public repository. The user explicitly requested publishing the code to `FinbridgeAI/-FinbridgeAI-`; the website source was pushed to that existing public repository on `main` (verified at commit `032cda672ea94d6931b58a1b053b0c46aa20c746`). This is source publication only: it neither switches the project’s canonical repository nor enables or deploys the backend.

## Project structure

- `public/index.html`, `public/tr/index.html` — bilingual pages and enquiry form.
- `public/app.js`, `public/styles.css` — existing client behavior and styling; estimator stays client-only.
- `server.js` — Node HTTP application, static serving, health/status routes and enquiry API.
- `src/enquiry.js` — request validation, policy gating, AES-GCM envelope and keyed HMAC helpers.
- `test/` — synthetic-data unit tests; no live database dependency.
- `Dockerfile`, `package.json`, `package-lock.json`, `.env.example` — pinned Node runtime, reproducible installation, runtime-only environment names and later container configuration.
- `finbridgeai-kvkk-postgres-migration.sql` — reviewed draft; role grants, durable shared throttling, KMS/HSM, retention scheduler and backup/deletion operations remain deployment work.

## Status

The bilingual site now has an active email contact link and the form is wired to the same-origin API, but both UI and API remain closed unless the server policy endpoint reports approved collection. The API source is not live until the one-way server capability, deployment routing and external PostgreSQL/key/privacy/operations gates are configured. Do not claim production or custom-domain deployment as complete before verification.
