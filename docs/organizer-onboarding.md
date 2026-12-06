# Organizer signup and manual review

This checkpoint implements individual organizer applications with basic manual
review: name, verified email, public website/social profile and planned events.
There are no identity-document uploads. Registration, email verification, MFA and
approval are separate steps; none automatically grants the next privilege.

## Try it locally

1. Follow the README setup, apply migrations with `pnpm db:migrate`, then start
   `pnpm dev`. Use the exact configured `APP_URL`.
2. Open `/organizers/signup` or choose **Become an organizer** on the homepage.
   Enter a name, email and a unique password of 14–128 characters.
3. Open the generated HTML preview in `.local/organizer-mail/` on your computer.
   No email is sent. Follow its verification link and choose **Verify email**.
   The link expires after one hour. Request another through the signup page if needed.
4. Sign in at `/admin/sign-in`. Set up an authenticator and store recovery codes
   privately. Complete MFA before submitting an application.
5. Enter a public HTTPS profile and 20–2,000 characters describing planned events.
   Submit once. The application becomes **under review** and cannot be edited online.
6. Review it using the maintenance commands below. Sign in again to see the outcome:
   approved applicants reach their events; other applicants see their application status.

Previews contain private email addresses and verification links. `.local/` is ignored
by Git, outside public assets, and uses restricted directory/file permissions.
Do not commit, upload or serve it. Delete previews after testing and before sharing
the workspace. Verification tokens travel in URL fragments and POST bodies, not
server request URLs. Verification does not automatically sign in the visitor.

Public signup is currently **enabled only for loopback HTTP `APP_URL` origins**.
Remote deployments return an unavailable response and show no signup invitation.
Real email transport, reliable delivery/retries, sender setup, abuse limits and
retention policies must be implemented and verified before opening applications
to the public. This local restriction also applies to verification and resend.

## Maintainer review

Run commands from a trusted terminal with `MIGRATION_DATABASE_URL`. That credential
must never be exposed to the web process. The runtime database role cannot grant
organizer membership, write reviews, or change submitted evidence.

```sh
pnpm organizer:review list
pnpm organizer:review show APPLICATION_USER_ID
pnpm organizer:review approve APPLICATION_USER_ID "reviewer@example.com" "Reviewed profile ownership and event plans."
pnpm organizer:review reject APPLICATION_USER_ID "reviewer@example.com" "Unable to establish the organizer profile."
pnpm organizer:review suspend APPLICATION_USER_ID "reviewer@example.com" "Access paused pending a follow-up review."
```

`list` shows the latest 100 applications; `show` displays the submitted evidence and
review history. These contain personal information; keep their output private.
Read the profile as untrusted external content. The app neither fetches nor embeds it.
Confirm that the profile plausibly belongs to the applicant and that event plans
fit the platform. Record your own reviewer identity and a concise reason. Do not put
identity documents, passwords, bank details or sensitive personal information in reasons.

Allowed transitions are pending → approved/rejected, approved → suspended, and
suspended → approved. Approval requires verified email and an enrolled authenticator.
Rejections are final in this initial flow; resubmission, appeal and editing are future
work. Do not delete application history as a shortcut. Review changes are serialized,
record the maintenance database identity, and revoke all of the applicant's sessions.
The applicant must sign in and complete MFA again. Review history is append-only to
the application; maintenance credentials remain trusted and can administer the database.

Applicants check decisions on `/organizers/apply`; decision emails and a reviewer web
dashboard are not implemented. Rejected/suspended applicants can still secure their
own accounts and view status. They cannot use organizer management, reporting or
refund APIs. Suspension removes organizer management access; it does not cancel
published events, refund buyers or revoke separately assigned gate-staff access.
Handle an affected event explicitly through the existing cancellation/refund process.
An already-authorized in-flight request may finish; subsequent calls recheck membership.

## Ownership and future teams

Approved individuals retain the existing `organizers.user_id` and
`events.organizer_id` ownership model. New applicant and review records reference
the same stable user ID; neither signup nor review transfers existing events.
Staff accounts remain separately provisioned and scoped to events.

A future teams migration should introduce organization workspaces and membership,
create one workspace per current organizer, backfill event workspace ownership,
then switch authorization through a reviewed migration. Keep original human actor
IDs in audits/check-ins and preserve event/order/payment identifiers. Backfill and
verify ownership before making a workspace owner mandatory or enabling invitations.
This checkpoint adds no speculative team roles or shared credentials.

## Validation

Run only the changed tests locally; CI runs the full regression suite:

```sh
pnpm test src/modules/onboarding/input.test.ts
pnpm test:integration tests/integration/onboarding.test.ts
pnpm build
pnpm exec playwright test tests/e2e/onboarding.spec.ts
```

Browser tests use synthetic accounts and private previews, verify denial before
email/MFA/approval, complete signup and review on desktop/mobile, and verify
suspension and session revocation. Database tests cover immutable submissions,
competing reviews, ownership preservation, and restricted runtime grants.
