-- FinbridgeAI enquiry-only API table; apply only to a user-selected PostgreSQL service.
-- This DDL is not a KVKK compliance guarantee. Configure encrypted DB/backups, external
-- key custody/rotation, approved retention jobs and role grants separately before production.
BEGIN;

CREATE SCHEMA IF NOT EXISTS app_enquiry;

CREATE TABLE app_enquiry.enquiries (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_payload_ciphertext bytea NOT NULL,
  encryption_key_version     smallint NOT NULL CHECK (encryption_key_version > 0),
  email_lookup_hmac          bytea NOT NULL CHECK (octet_length(email_lookup_hmac) = 32),
  hmac_key_version           smallint NOT NULL CHECK (hmac_key_version > 0),
  idempotency_key_hmac       bytea UNIQUE,
  idempotency_hmac_key_version smallint,
  category                   text NOT NULL CHECK (category IN ('cash_flow', 'partnership', 'support', 'other')),
  locale                     text NOT NULL CHECK (locale IN ('en', 'tr')),
  processing_purpose_code    text NOT NULL DEFAULT 'enquiry_response',
  legal_basis_policy_version text NOT NULL,
  privacy_notice_version     text NOT NULL,
  notice_presented_at        timestamptz NOT NULL,
  status                     text NOT NULL DEFAULT 'new'
                               CHECK (status IN ('new', 'in_review', 'responded', 'closed')),
  submitted_at               timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at                 timestamptz NOT NULL DEFAULT clock_timestamp(),
  retention_due_at           timestamptz NOT NULL,
  retention_policy_version   text NOT NULL,
  CHECK (
    (idempotency_key_hmac IS NULL AND idempotency_hmac_key_version IS NULL)
    OR (idempotency_key_hmac IS NOT NULL
        AND octet_length(idempotency_key_hmac) = 32
        AND idempotency_hmac_key_version IS NOT NULL
        AND idempotency_hmac_key_version > 0)
  ),
  CHECK (retention_due_at >= submitted_at)
);

CREATE INDEX enquiries_queue_idx ON app_enquiry.enquiries (status, submitted_at DESC);
CREATE INDEX enquiries_email_hmac_idx ON app_enquiry.enquiries (email_lookup_hmac, submitted_at DESC);
CREATE INDEX enquiries_retention_idx ON app_enquiry.enquiries (retention_due_at);

REVOKE ALL ON SCHEMA app_enquiry FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA app_enquiry FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA app_enquiry FROM PUBLIC;

COMMIT;

-- Before production, provision separate DB roles outside this file:
-- * table/schema owner for migrations only;
-- * public API role with only required schema USAGE and INSERT (no read/update/delete);
-- * separately authenticated staff access with least privilege and audited reads;
-- * scheduled retention worker with policy-approved deletion scope.
-- Configure and test database TLS, backup expiry, restore, retention and rights-request deletion.
