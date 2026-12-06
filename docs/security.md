# Security requirements and launch gates

Security is a release criterion, not a warranty. This document distinguishes the
implemented foundation from controls still required before customer use.

## Implemented in checkpoint 1

- Strict TypeScript and runtime origin configuration validation with redacted errors.
- Server-only configuration boundary, ignored environment files, explicit public-variable rule.
- Nonce CSP, no framing, no MIME sniffing, suppressed referrers, restricted browser permissions.
- No production browser source maps or framework identification header.
- Production build/browser smoke tests plus configuration and script-policy tests.
- Lockfile-based installs and a dependency audit command/CI job.

## Threats and required controls before the relevant feature ships

| Threat                          | Required control and verification                                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Account takeover                | Maintained auth, organizer MFA, secure HttpOnly/SameSite cookies, CSRF protection, recovery/session revocation, sign-in rate limits      |
| Unauthorized object access      | Deny by default; authorize every service entry and event/resource lookup; tests for cross-event/staff/guest access                       |
| Forged payment/replay           | Raw-body signature validation, provider verification, immutable totals, unique references and transactional idempotency                  |
| Overselling/duplicate entry     | Real PostgreSQL concurrent integration tests, atomic state transitions, unique admission/check-in constraints                            |
| Ticket theft/enumeration        | Random separate access/QR credentials, expiry/revocation, neutral retrieval responses, no-referrer and private/no-store ticket responses |
| Injection/XSS                   | Runtime validation, parameterized queries, sanitized event rich text, CSP, no arbitrary HTML rendering                                   |
| Brute force/resource exhaustion | Shared rate limits, bounded payloads/quantities, provider timeouts and bounded retries; never rely on per-process memory in production   |
| PII/secret exposure             | Minimal fields, structured redacted logs, no raw webhook payloads/tokens in logs, managed secrets, secret scanning before release        |
| Malicious uploads/exports       | Limit file types/sizes, validate bytes, safe storage/serving; prevent CSV formula injection                                              |
| Data loss                       | Managed encrypted backups, separate privileges, verified restore drill, migration rollback/recovery plan                                 |
| Supply-chain compromise         | Review dependency advisories and lifecycle scripts; pinned direct dependencies, lockfile, regular updates                                |

Roles start with approved organizers and event-scoped check-in staff. Public
applications never directly grant administrator or organizer access.
Do not implement a homemade authentication system. No API keys, payment credentials,
PII, access URLs or session tokens may appear in NEXT_PUBLIC variables or analytics.

## Launch review

- Resolve all relevant controls above and test their failure/recovery behavior.
- Select hosting region and limits; enforce TLS and trusted proxy configuration.
- Keep test and live provider keys/data separate; restrict runtime database role.
- Run dependency and secret scanning and review unresolved findings explicitly.
- Establish alerting for payment exceptions, issuance failures and worker backlog.
- Test restore and event-day fallback procedures; assign incident ownership.
- Define retention/deletion and incident-response procedures for customer data.
- Review applicable privacy obligations, customer terms and refund policy with
  appropriate professional support. Engineering does not establish legal compliance.
- Consider an independent security review before accepting real customer payments.

Report security issues privately to the maintainer; never include credentials or
customer information in public issue reports. A public reporting contact must be
established before launch.

## Added in checkpoint 2

- Restricted local runtime role, separate migration credential and loopback-only Docker port.
- Remote PostgreSQL TLS certificate validation and rejection of SSL URL overrides.
- Bounded connection pool/timeouts and redacted connection/migration errors.
- Database constraints for ownership, amounts, snapshot immutability and admission identity.
- Real PostgreSQL tests for cross-event/currency violations, migration reruns, rollback,
  concurrent inventory updates and duplicate admissions.
- Checkpoint 2 exposed no public routes; checkpoint 3 adds authorized management and published event reads.
- The migration tool's legacy esbuild dependency is overridden to a patched version;
  migration compatibility is tested rather than ignoring the advisory.

## Added in checkpoint 3

- Maintained Better Auth authentication, provisioned organizers only, mandatory TOTP
  and per-session verification; recovery codes supported and device trust disabled.
- Server-side event ownership checks, unpublished-event isolation, active membership
  checks, and an append-only application audit trail.
- Explicit auth endpoint allowlist, exact-origin checks for mutations, bounded JSON,
  persistent throttling, input validation and plain-text event descriptions.
- Runtime role cannot grant organizer access or modify/delete audit history.
- HTTPS-only artwork URLs rendered directly in the browser with suppressed referrers;
  CSP permits HTTPS images, so organizers must use trusted artwork hosts.
- Desktop/mobile tests exercise enrollment, older unverified sessions, password-only
  denial, recovery-code login, deactivation, draft privacy and cross-owner access.
- Concurrent PostgreSQL tests cover atomic authentication limits and expiry.

See [organizer operations](organizer-access.md) for setup and limitations. Recovery
administration, rate-limit cleanup, host-specific proxy and
edge controls, monitoring, and a production security review remain launch gates.

## Added in checkpoint 4

- Guest access uses a random HttpOnly/SameSite cookie, secure host-only cookies on
  HTTPS, hashed database credentials, bounded lifetime and no credentials in URLs.
- Order APIs omit buyer contact details, deny cross-guest access and reject client
  pricing, oversized requests and foreign-origin mutations.
- Shared and guest throttles bound checkout calls; deployment-specific anti-bot
  protections and quota tuning remain required before public sales.
- Transactional inventory reservations, immutable commercial snapshots, retry keys,
  deterministic row locking and expiry/cancellation prevent duplicate reservations
  on retry and overselling under tested contention.
- Expiry worker and operational guidance added. Production scheduling, backlog
  alerts, buyer-data retention/deletion and recovery remain deployment gates.
- No payment confirmation or admission issuance is exposed; even zero-price orders
  remain pending. See [checkout operations](checkout.md) for limits and tests.

## Payment initialization review step

Paystack checkout initialization is opt-in and test-only. Live credentials are
rejected. Saved order amounts, guest authorization, durable single-attempt records,
provider URL/reference validation and bounded requests protect this initial path.
Ambiguous outcomes block new attempts; returns never mark an order paid. Customer
payments remain disabled pending verification, recovery and the remaining launch
gates. See [payment setup](payments.md).

## Payment verification review step

- Webhooks require raw-byte HMAC-SHA512 verification and bounded payloads. Durable
  receipts/jobs are committed before acknowledgment; raw provider payloads are not retained.
- Verification uses a fixed provider endpoint and checks the reference, test domain,
  currency and exact saved amount. Guest references do not authorize access alone.
- Confirmation atomically records payment, fees and one fulfillment and moves inventory;
  successful payments and paid orders cannot regress to unpaid states.
- Worker leases, backoff, missed-job recovery and attention escalation protect against
  crashes and ambiguous outcomes. Rechecks require organizer MFA and ownership.
- Late inventory failures and duplicate successful charges are recorded for manual review;
  no automatic refund or ticket issuance is claimed.
- Test-account recovery verified. Public webhook delivery, worker supervision, incident
  alerts, retention, refund operations and production readiness remain launch gates.

### Dependency remediation — 2026-12-06

The December review found 27 audit findings in the pinned dependency tree, including
critical findings. Runtime packages are now pinned to Next.js / `@next/env` 16.4.5,
Better Auth 1.7.29 and Zod 4.6.7. Next's ESLint configuration is aligned at 16.4.5;
Vitest is 5.1.2. The lockfile refresh also updates affected lint dependencies,
including TypeScript ESLint/minimatch and cross-spawn.

Upstream patch references include the [Next.js security advisory](https://github.com/vercel/next.js/security/advisories/GHSA-mfr8-8qww-v76h)
and [Better Auth security advisory](https://github.com/better-auth/better-auth/security/advisories/GHSA-965c-763c-88jm).
An audit finding identifies an affected dependency version; it does not establish
that this application's enabled features were exploitable or that a compromise occurred.

The Vite 8.3.x peer resolution, nested Zod 4.x validators and cross-spawn 7.x
resolutions have narrow patched version overrides because the lockfile retained vulnerable copies after direct
updates. Remove these overrides when normal resolution reliably chooses patched
versions, and verify the complete dependency tree rather than only direct packages.
The existing Drizzle loader esbuild override remains in place.

`pnpm audit:deps` checks production dependencies and then the complete tree, without
any advisory exclusions. The former braces exception, which expired on 2026-10-20,
has been removed rather than extended. Findings, inconsistent counts, nonzero audit
exits, registry errors and malformed/incomplete reports fail the check. New tests
exercise those failure paths using synthetic CLI responses without registry access.

A passing audit is a point-in-time dependency check, not a production security
certification. Keep regular reviews and assess new advisories. ESLint 9's support
status and the legacy Drizzle loader still require a planned tooling upgrade; neither
is justification for suppressing security findings or incompatible peer requirements.

## Test ticket issuance review

Tickets are now issued atomically with verified payment fulfillment. Credential hashes
and dedicated-key AES-256-GCM envelopes are separate from public references and guest
retrieval authorization. Envelopes bind ticket identity and key/version context. Missing
keys fail closed. Private viewing/downloads require the checkout cookie and do not extend
its 24-hour authorization window. See [key management and remaining launch gates](tickets.md).
A transactional outbox and durable private retrieval are implemented with local-only email previews; see [delivery security and operations](delivery.md). External email delivery and managed production key storage remain pending. Online test staff check-in is now implemented. Actual public Paystack webhook delivery
passed on 2026-10-10; its temporary tunnel and proxy were closed afterward.

## Online test check-in review

Event-scoped staff assignments reuse the maintained authentication system and per-session
MFA. Each gate service checks the live session and event authorization. QR and manual
admissions share transactional order/ticket checks, unique admission records and atomic
audit writes. Lookup is private, bounded and excludes contact/payment/credential data.
The runtime cannot grant staff access or change/delete admission records. See
[check-in operations](check-in.md) for revocation timing and failure handling.
Physical device/venue testing, operational account recovery, production monitoring,
refund/cancellation workflows and independent security review remain launch work.

## Organizer reporting review

Report services recheck MFA, session expiry, active organizer membership and event
ownership in a consistent database snapshot. Gate staff cannot view/export organizer
reports. Search and export requests use same-origin private POSTs, bounded pagination,
export row caps and per-account throttles. Fixed CSV column allowlists exclude ticket
credentials and payment secrets. Potential formula cells receive a visible text prefix;
exports are audited before delivery. Exported buyer contact data remains sensitive;
see [reporting operations](reporting.md) for handling and remaining launch limits.

## Account security management

Verified organizer and staff sessions can change passwords and revoke other/all sessions. Password changes force session rotation and fresh MFA verification, and successful responses omit the new session token. Same-origin checks, persistent throttles and live membership/MFA checks apply. Security mutations record requested/completed audit events without credential material. See [account security operations](account-security.md), including non-atomic failure handling and remaining administrative recovery requirements.

## Operations visibility

A private `pnpm ops:check` command reports overdue reservations and worker queues,
attention states, and paid orders missing tickets or fulfillment. The connection
is read-only and output contains aggregate counts only. External alert delivery,
missing-run detection and process supervision remain deployment gates; see
[operations health](operations.md).

## Backup recovery verification

CI runs a synthetic `pg_dump`/`pg_restore` drill in disposable local databases,
checking restored data, constraints, triggers and encrypted ticket recovery. It
never backs up or restores the application database. Managed encrypted backups,
point-in-time recovery, separate key retrieval, runtime grants and a hosted restore
rehearsal remain launch gates; see [backup and recovery](backup-recovery.md).

## Organizer onboarding

Local individual signup separates email verification and per-session MFA from
manual approval. The existing auth HTTP allowlist still blocks native public
signup/verification routes; a bounded, same-origin, throttled adapter accepts only
explicit fields and returns neutral signup/resend responses. Verification links
use URL fragments and a deliberate POST; they never auto-sign in a visitor.

Applicant identities and submitted evidence confer no event privileges. Runtime
credentials can insert submissions but cannot edit evidence, grant organizer
membership, write reviews or rewrite review history. Maintenance reviews serialize
on the application, record reviewer/reason and database identity, and revoke all
sessions. Privileged services continue checking active membership and MFA.

Private local email previews are the only verification transport. Remote signup is
closed until real mail, delivery reliability and deployment abuse/retention controls
are reviewed. See [onboarding operations](organizer-onboarding.md) for suspension
boundaries and the planned migration to organization ownership.
