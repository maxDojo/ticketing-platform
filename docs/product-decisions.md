# Product checkpoint — 2026-12-06

These decisions refine the reusable product direction in PR #19. They describe the
next product plan; this security checkpoint does not implement signup, approval,
organization teams or fee collection.

## Accepted direction

- **Public organizer signup with manual verification.** People can apply publicly;
  organizer approval is reviewed by a human. The next design must distinguish account
  creation, email verification and approval to operate as an organizer.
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

1. Verification evidence, reviewer identity, approval/rejection/suspension states,
   organizer notifications and what unapproved accounts may do.
2. The individual-to-organization ownership migration, future membership model and
   audit/history preservation. Keep a single organizer owner in the current release.
3. Flat fee amount, percentage, buyer-versus-organizer fee bearer, rounding, minimums
   or caps, and refund treatment.
4. For group packages, whether “per ticket” means each purchased package or each
   admission. Also decide whether percentage fees use the discounted ticket value.
5. Who receives live funds, how organizers are settled, and who funds refunds and
   handles disputes. Public organizer signup does not resolve the money-flow model.

## Checkpoint boundary

Fix audited dependencies, validate the change and review before adding product
features. Signup stays provisioned-only and payments stay test-only until their
respective changes are explicitly implemented and verified.
