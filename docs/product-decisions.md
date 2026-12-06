# Product checkpoint — 2026-12-06

These decisions refine the reusable product direction in PR #19. The dependency
security checkpoint is complete. The next onboarding checkpoint implements a
local signup/review flow; teams and fee collection remain planned work.

## Accepted direction

- **Public organizer signup with manual verification.** People can apply publicly;
  organizer approval is reviewed by a human. The next design must distinguish account
  creation, email verification and approval to operate as an organizer. The accepted
  basic review collects name, verified email, public website/social profile and event
  plans, with no identity-document uploads.
- **Individual organizer accounts initially, with a path to organization teams.**
  Preserve event ownership and authorization boundaries and design a migration path
  for future shared ownership/membership. Do not introduce speculative roles, shared
  credentials or a team-management UI during this checkpoint.
- **Flat per-ticket fee plus a percentage of ticket value.** This is TicketSquare's
  pricing direction. Exact numbers and charging rules have not been specified.

Paystack remains the payment provider. The prior decision to absorb Paystack
processing fees by default remains in effect; those fees are distinct from the
TicketSquare platform charge. Promo codes and complimentary issuance remain deferred.

## Details to finalize before implementation

1. Production email delivery and decision notifications, review turnaround/support,
   rejected-application appeals and retention. The initial implementation uses a
   maintainer command with recorded reviewer identity and reason; unapproved users
   can secure their own account and submit/check an application, but cannot manage
   events. Pending applications can be approved/rejected; approved accounts can be
   suspended and later restored. See [onboarding](organizer-onboarding.md).
2. The individual-to-organization ownership migration, future membership model and
   audit/history preservation. Keep a single organizer owner in the current release.
3. Flat fee amount, percentage, buyer-versus-organizer fee bearer, rounding, minimums
   or caps, and refund treatment.
4. For group packages, whether “per ticket” means each purchased package or each
   admission. Also decide whether percentage fees use the discounted ticket value.
5. Who receives live funds, how organizers are settled, and who funds refunds and
   handles disputes. Public organizer signup does not resolve the money-flow model.

## Checkpoint boundary

Security PR #20 and product-direction PR #19 have merged. The next checkpoint adds
individual signup, email verification, MFA and manual approval with local private
email previews. Remote signup stays closed pending real email, and payments stay
test-only. Fee amounts, collection and settlement require their own review before code.
