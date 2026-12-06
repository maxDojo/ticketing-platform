# TicketSquare: current product and direction

Reviewed against the repository and accepted decisions through 2026-12-07. This is a description of implemented
behavior and open decisions, not a promise that the platform is production-ready.
The [project context](../TicketSquare%20%E2%80%94%20PROJECT_CONTEXT.md) contains the broader
specification; its future features should not be mistaken for completed work.

## Product direction

TicketSquare is a reusable, mobile-first event ticketing product for organizers,
buyers and gate staff. It supports the lifecycle from event configuration to
purchase, ticket access, admission and reporting. Its brand remains TicketSquare.ng.

The original pilot event has passed. Product decisions and release readiness are no
longer tied to that event. The target is a reliable product that can serve multiple
organizers and repeated events, with configuration and ownership kept per event.

General-purpose does not yet mean every kind of ticketing. The current model fits
online sales of general-admission categories and group packages for physical events.
It has no reserved-seat maps, recurring-event series, subscriptions, virtual-event
access, public discovery marketplace or multi-country settlement system.

The present build is best described as a **multi-event ticketing application with
manual organizer approval and a test-mode payment lifecycle**.
It is not yet a self-service commercial organizer platform. Live payments are
rejected by configuration and customer emails are local previews only. Individual
signup can be tested locally; remote signup stays closed pending real email delivery.

## Users and ownership

| User       | Current experience                                                                          | Boundary                                                                 |
| ---------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Buyer      | Opens an event link, checks out without an account, accesses and recovers tickets           | Private access is tied to a checkout browser or valid recovery link      |
| Organizer  | Creates and manages owned events, ticket categories, reports, refunds and cancellation      | Cannot access another organizer's events or buyer records                |
| Gate staff | Opens assigned events, scans QR codes, searches admissions and checks guests in manually    | Event-scoped access; no organizer financial reporting rights             |
| Applicant  | Registers locally, verifies email/MFA, submits a public profile and event plans             | Cannot manage events until a maintainer approves the application         |
| Maintainer | Reviews organizer applications, provisions staff, operates workers, investigates exceptions | Trusted maintenance access, not a public platform-administration console |

Organizer and staff accounts use passwords and mandatory authenticator MFA.
Recovery codes are supported. Account security pages allow password changes and
session revocation. Losing both the authenticator and recovery codes still needs a
verified administrative recovery procedure; there is no public bypass/reset flow.

[Organizer onboarding](organizer-onboarding.md) uses a maintainer command for
approval, rejection and suspension, with reviewer identity/reason and session
revocation. Applicants check decisions in their account. No identity-document uploads,
reviewer dashboard, decision emails or online application editing are implemented.

An organizer can own multiple events. Each event currently has one organizer owner;
there is no shared organization workspace, co-owner invitation flow, finance role,
organization-level billing or ownership-transfer workflow. Staff accounts and their
assignments are managed through maintenance commands rather than an organizer team UI.

## Event setup and public pages

Organizers can create/edit events with a name, unique URL slug, description, venue,
timezone, start/end time, artwork URL and reservation duration. Local event times are
converted to stored instants; ambiguous or invalid local times are rejected.
Artwork is an external HTTPS URL, not a managed upload library. Descriptions are
plain text rather than an unrestricted rich-text publishing system.

Published events have shareable `/events/<slug>` pages with ticket categories and
availability. Drafts are private to their owner. Cancellation is a permanent action
that stops sales and online entry. It does not automatically refund every purchase.

The homepage remains a coming-soon page. There is no public event directory, search,
category browsing, organizer storefront or promoter landing-page system. Buyers
reach events through direct links. Existing screens are functional mobile-oriented
interfaces; final visual alignment with the accepted Stitch design still needs review.

## Ticket categories, packages and inventory

An event can offer multiple named categories, each with a description, price,
capacity, sales window, active status, purchase quantity bounds and admissions per
unit. Current prices and checkout use naira/NGN. Currency fields in the database do
not constitute a working multi-currency product.

A package is a purchasable unit. For example, a table package with six admissions
uses one unit of inventory and issues six separate admission credentials. Group
members can arrive separately. This is not an assigned seating/table layout.

Capacity distinguishes reserved units from sold units. Checkout reserves inventory
transactionally, and expiry/cancellation releases unpaid holds. Concurrency checks
protect the final available units from overselling. Orders snapshot pricing and
admission entitlement, so later category edits do not rewrite purchases.

Reservation duration is set by the organizer: one to 1,440 minutes, default ten.
An order keeps the duration captured at creation. One checkout is limited to one
event, at most 20 distinct categories and at most 500 admissions. These are current
safety limits, not measured production capacity guarantees.

## Buying tickets and payments

The buyer selects quantities, provides a name/email and optional phone number, and
receives a pending order with a reservation countdown. The server calculates the
amount; submitted client totals are not trusted. Buyers do not need accounts.

Order retries reuse the same purchase intent instead of creating duplicate holds.
Private browser access is time-limited. Buyers can cancel eligible unpaid orders;
once payment initialization starts, cancellation is restricted to avoid racing a
payment that may already have happened.

Paystack hosted checkout is the sole payment integration. Card details are handled
by Paystack, not by TicketSquare. Webhooks are signature-checked, payment details are
verified server-side, and a browser redirect is not accepted as proof of payment.
Amounts, currency, reference and provider mode must match the saved purchase.

Successful confirmation records fulfillment, commits inventory and issues tickets
atomically. Duplicate signals do not create extra admissions. Late payments can
reacquire available stock; if stock is unavailable, the payment needs review rather
than taking another buyer's inventory. Extra successful charges are recorded as
exceptions rather than extra sales. Workers retry/reconcile uncertain outcomes.

Current limits and financial decisions:

- Only test mode is implemented. Live secrets are rejected; production enablement
  requires reviewed changes and provider/operational verification.
- The existing decision is to absorb Paystack processing fees by default. Provider
  fees are recorded separately; no configurable platform commission model exists.
- The deployment uses one Paystack configuration. There are no per-organizer payment
  connections, subaccount routing, split-payment rules or organizer payouts.
- A zero-price category can be configured, but free orders do not complete the
  current payment/issuance flow. Free registration and complimentary tickets are
  not finished features.
- A general ledger, organizer balance, payout schedule and settlement reconciliation
  are not implemented. Sales reports must not be presented as proof of settled funds.

The fund recipient, merchant responsibility, organizer settlement and refund funding
model must be decided before handling live payments for external organizers.

## Ticket access, delivery and sharing

Each admission has its own random QR credential. Credentials are stored as hashes
plus encrypted recoverable material; knowing a public ticket reference does not
itself grant ticket access. Validity is checked against current server records.

The wallet displays event details, category, ticket reference and QR for each
admission. Buyers can download individual QR PNGs and share them with intended group
members. These are QR images, not complete branded PDF/printable tickets containing
all event details. Sharing a QR shares the same admission; it is not a tracked ticket
transfer, ownership change or credential replacement.

Ticket issuance queues delivery independently, so delivery failure need not roll
back payment. Today the worker writes private HTML previews into `.local/ticket-mail`;
it does not send email. Real delivery, bounce handling and sender-domain setup remain.

Recovery uses buyer email plus order reference to request a new access link. Public
responses are neutral to avoid revealing whether a purchase exists. Links expire,
are single-use and grant private browser access to the order. The checkout browser
window and recovery links/sessions currently use 24-hour limits. A recovery link
covers the whole order; buyers should share individual admission downloads instead.

The current buyer identity is not a complete attendee profile system. There is no
per-admission name collection/editing workflow, attendee account history, transfer
approval, custom registration questionnaire or guest-list management UI.

## Gate operations

Authorized staff select an assigned event and scan a QR with the device camera.
The owning organizer can also operate the gate. Camera frames are decoded locally.
A valid scan records admission server-side; concurrent/repeated scans cannot admit
the same ticket twice. A group member's scan does not consume the other admissions.

Staff can search by buyer name, exact email, order reference or ticket reference.
They see limited admission information, not financial details or QR secrets. Search
results can identify the buyer rather than the actual attendee. Manual admission
requires confirmation and an operational reason, and uses the same validity and
duplicate-entry protections as scanning. Check-ins record actor, time and method.

Current operating boundaries:

- Online only: failed/offline requests must not be treated as successful admission.
- Cancelled/refunded tickets and unpublished/cancelled events cannot admit guests.
- No re-entry or undo workflow; already-used tickets need staff escalation.
- No configurable doors-open/doors-close window; published events can scan before
  their advertised start.
- No hardware scanner integration, offline synchronization or seating enforcement.
- Real phones, printed QRs, lighting, multiple operators and venue connectivity still
  require rehearsal beyond automated browser tests.

## Organizer visibility

Per-event reports include orders, admissions, inventory, historical fulfilled sales,
verified payment collections, known processing fees, check-in counts, confirmed
refunds and unresolved approvals. Duplicate successful charges are distinguished
from fulfilled sales; pending orders are not treated as completed sales.

Owners can filter/search lists and export CSVs. Views are paginated; exports are
bounded to 10,000 matching rows and include formula-injection precautions and audit
records. Exports can contain buyer contact details and require private handling.

There is no organization-wide business dashboard, cross-event comparative analytics,
promoter performance reporting, tax/accounting ledger or provider settlement report.
Reports use explicit requests rather than continuously updating live dashboards.

## Refunds and cancellation

An organizer can approve a full refund for an eligible verified test payment. A
refund of the fulfilling payment invalidates the order's admissions before provider
contact and is refused if any admission has already checked in. Refunds for excess
payments preserve the legitimately purchased admissions.

The worker uses a persistent dispatch fence and provider inspection to avoid blindly
resubmitting after an uncertain response. Attention cases require human review.
Only provider-confirmed completion marks the local refund processed. Refunds do not
restore sold inventory or automatically make invalidated admissions usable again.

Event cancellation stops selling/admission but does not bulk-refund or notify buyers.
Partial refunds, bulk cancellation refunds and external refund/cancellation emails
are not implemented. A final account-specific sandbox refund outcome still needs
confirmation; automated provider mocks are not a substitute for that verification.

## Security, operations and release readiness

Implemented foundations include per-request browser protections, strict input and
origin checks, persistent throttles, owner/event authorization, MFA, protected
sessions, encrypted ticket credentials, audit records and separate runtime/migration
database credentials. Database constraints and transactions protect money, inventory
and check-in invariants. These controls are not a guarantee against incidents.

Background processes handle reservation expiry, payment verification, delivery and
refund reconciliation. `pnpm ops:check` reports aggregate backlog/attention and paid
order inconsistencies without modifying records. Scheduling, process supervision,
external alerts and missing-run detection are not deployed by that command.

`pnpm db:restore-drill` exercises a synthetic PostgreSQL dump/restore, table and
schema-protection comparisons, and encrypted ticket recovery in disposable databases.
It is not production backup storage, point-in-time recovery or a hosted recovery test.

The December audit findings were remediated in [PR #20](https://github.com/maxDojo/ticketing-platform/pull/20),
now merged. Both CI runs passed 193 tests, the restore drill, production build and
production/full dependency audits without exclusions. The expired development-only
exception was removed. See [dependency remediation](security.md) for versions and
scope. This is point-in-time validation, not a guarantee against future vulnerabilities.

Outstanding release work includes live payment review, real email, HTTPS hosting,
trusted proxy/abuse controls, managed secrets/backups, verified account recovery,
retention/deletion, customer terms/support/refund procedures, load and event-day
rehearsals, and production security review. No production deployment is claimed here.

## Decisions for the next product plan

The [2026-12-06 checkpoint](product-decisions.md) accepts public organizer signup
with manual verification, individual accounts initially with a migration path to
teams, and a flat per-ticket fee plus a percentage of ticket value. Signup and review
are now implemented for local testing; production email, teams and fee collection
remain unfinished. The remaining choices are below.

| Decision                           | Current baseline                                                   | What needs choosing                                                                       |
| ---------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Initial customers and event types  | General-admission categories and group packages                    | Which organizers and event formats the reusable release should serve first                |
| Organizer onboarding               | Local signup, verified email/MFA, maintainer review command        | Production mail, decision notifications, support/appeals, retention and review operations |
| Ownership and teams                | One owner per event; event-scoped gate staff                       | Future team migration and ownership/history preservation; individual accounts first       |
| Money flow                         | One test Paystack configuration                                    | Who receives funds, how organizers are settled, and who bears refunds/disputes            |
| Pricing                            | No platform commission system; processing fees absorbed by default | Flat/percentage amounts, fee bearer, package-versus-admission basis and refund treatment  |
| Buyer journey                      | Direct event links and guest checkout                              | Whether discovery, buyer accounts, attendee names or custom registration are required     |
| Ticket artifact and communications | Wallet, QR PNGs and local previews                                 | Full printable ticket design, email content, reminders and cancellation notices           |
| Gate policies                      | Online single-use admission                                        | Entry windows, re-entry, fallback procedure and supported devices                         |
| Discounts and free admission       | Promo codes/complimentary issuance deferred                        | Whether to include free registration, guest lists or promotions in the next release       |
| Promoters                          | Not implemented                                                    | Whether attribution belongs in the initial reusable product or a later release            |
| Launch operations                  | Local/test tooling and CI                                          | Hosting, support ownership, recovery targets and staged rollout criteria                  |

Preserve the existing security and financial invariants while refining these choices.
A change in positioning should not trigger a rewrite of working inventory, payment
or admission logic, or silently enable live processing.
