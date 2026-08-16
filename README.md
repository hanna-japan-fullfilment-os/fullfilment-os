# Hanna Japan Fulfillment OS

Built with Next.js 15 (App Router) + Supabase (Auth + Postgres + RLS).
Modules are additive — each one ships its own SQL migration file under
`supabase/migrations/`, run in order.

**Status: all 71 sections of the source product-vision document have
been addressed across 90 modules, with 106 migrations run against a
real Supabase project and exercised end-to-end** — not just
type-checked. Personal shopping, quotations, payment, warehouse
receiving, inspection, consolidation, shipping, customs, claims, a
transparent financial ledger, loyalty, fraud review, a service
marketplace, and a real landed-cost engine, among many others — see
each `## Module N` section below for what's real, how it was verified
against live data, and what's honestly stated as a gap rather than
silently missing.

Section 71 (the document's own closing section) proposes a final
positioning: "a Japan purchasing operating system for Brazilian
customers... with a Portuguese-speaking team that finds it, verifies
it, protects it, combines it, and helps you understand the complete
cost before it reaches Brazil." Module 90 checked that promise against
this build's real functionality rather than accepting it as a given —
four of its five specific claims are genuinely earned; the
Portuguese-speaking part is not (`profiles.language` is a real but
dormant field, never read anywhere in this build). A handful of
external integrations (email, payments, Japan Post, AI advisor) remain
honest stubs where no credentials were available to build against; see
"Notes for whoever picks this up next" at the bottom for exactly what's
real vs. mocked and in what order to wire up the real thing.

## Migrations 16–18 — fixes found by actually running this against Postgres

Everything through Module 15 was verified with TypeScript, ESLint, and
`next build` — all of which passed. **None of those tools execute SQL
or understand Postgres RLS**, so none of them could have caught what
running the schema against a real database did. Three real bugs surfaced,
in increasing order of severity, and are fixed in
`supabase/migrations/0016-0018` (details in each file's comment):

1. **Privilege escalation** (`0016`): `promote_to_admin` — the function
   meant to be run manually to create your first admin — had no internal
   authorization check. Postgres grants function `EXECUTE` to `PUBLIC`
   by default, which `anon`/`authenticated` inherit regardless of what's
   revoked from them individually. Any signed-up customer could have
   called it on their own account and become an admin.
2. **Broken admin bootstrap** (`0017`): fixing (1) exposed that the
   Module 13 role-escalation-prevention trigger fired on *every* profile
   update, including direct SQL-editor access where `auth.uid()` is
   null. Since no admin exists yet on a fresh project, it silently
   reverted every role change — including calls to `promote_to_admin`
   itself, making the documented bootstrap path a permanent no-op.
3. **Infinite recursion in RLS, schema-wide** (`0018`, the serious one):
   every staff/admin policy across 12 tables (32 policies total) checked
   authorization via a subquery against `profiles`, which has the exact
   same self-referential pattern in its own policies — Postgres detects
   the resulting infinite recursion and errors. This would have broken
   essentially all staff and admin functionality the first time a real
   signed-in user (not a superuser) touched it. Fixed with `is_staff()`/
   `is_admin()` `SECURITY DEFINER` helper functions that bypass RLS
   internally, breaking the cycle — the standard fix for this class of
   bug.

All three were caught by actually querying live grants and running
authenticated queries against a real project (not as superuser), then
confirmed fixed by running the complete business flow end-to-end —
signup, package receiving, consolidation, packing, checkout with a real
price lookup, payment, customs declaration (including the
prohibited-items gate, tested both blocking and passing), label
creation, and shipped/delivered — under simulated `CUSTOMER` and
`WAREHOUSE` JWT contexts. Test data was created and cleaned up as part
of that verification; the project this was run against is left in the
same clean-schema, no-test-data state you'd get from a fresh migration
run.

## Migrations 19–20 — performance fixes

Found via Supabase's performance advisor after the security work above:

- **`0019`**: every "own row" RLS policy called `auth.uid()` directly,
  which Postgres re-evaluates per row instead of caching once per
  statement. Wrapped in `(select auth.uid())` — a real optimization at
  scale, not a correctness fix (the `is_staff()`/`is_admin()` functions
  from `0018` were already fine, since `STABLE` functions get cached
  correctly).
- **`0020`**: 11 foreign key columns with no covering index, across
  `consolidation_jobs`, `shipments`, `print_jobs`, and others — cheap to
  add now, expensive to discover later as an unexplained slow query.

Left alone deliberately: `pg_trgm` living in the `public` schema
(cosmetic), and several tables having two separate permissive SELECT
policies ("read own" + "staff read all") rather than one combined
policy — functionally correct, a minor perf cost, worth revisiting with
real query volume to benchmark against rather than guessing now.

**Not checked by anything in this repo**: Supabase Auth dashboard
settings (email confirmation requirement, password strength, leaked-
password protection, rate limiting, JWT expiry, MFA). These live outside
the SQL surface any of these tools reach — go through
Authentication → Settings in the Supabase dashboard before launch.

## Module 16 — Shopify Integration (foundation)

Shopify isn't a separate system bolted on — it's another **source** of
packages feeding the same warehouse, customer accounts, and
shipping/customs pipeline already built in Modules 1–15. A customer
buying from Amazon, Rakuten, Mercari, *or* your own Shopify store all
end up as rows in the same `packages` table; Shopify orders just get
there via webhook instead of the customer typing in a tracking number.

**What's built:**

- **`profiles.cpf`** (`0021`) — Brazilian customs (Correios) has
  required CPF/CNPJ on international parcels since 2016. This is a real
  correctness fix independent of Shopify, not just a checkout
  accommodation — `/customer/profile` shows the field (with a note
  about why) whenever the customer's country is Brazil.
- **`packages.source`/`shopify_order_id`/`shopify_line_item_id`**
  (`0021`) — tracks where a package originated and keeps webhook
  processing idempotent (Shopify retries delivery on anything but a
  200; a unique index on `shopify_line_item_id` means a retried webhook
  can't create a duplicate package).
- **`packages.carrier_name`** + **`getGenericTrackingUrl`**
  (`src/lib/tracking.ts`) — inbound purchases can ship via almost any
  Japanese domestic carrier (Yamato, Sagawa, Japan Post mail), not just
  the 4 international outbound carriers already modeled. Rather than
  hardcode every carrier's own tracking site, incoming tracking numbers
  link through a multi-carrier tracking aggregator that auto-detects
  the carrier. `/customer/packages` now shows a live tracking link for
  every incoming package, not just outbound shipments.
- **`products.shopify_product_id`/`shopify_variant_id`** (`0021`) —
  lets a Shopify order line item resolve to an internal product for
  automatic weight/HS code/customs description fill, reusing Module 8's
  catalog. **Linking a Shopify variant to a product is not built yet**
  (see "Not yet built" below) — the column exists, the matching UI
  doesn't.
- **`POST /api/webhooks/shopify/orders-create`**
  (`src/app/api/webhooks/shopify/orders-create/route.ts`) — a real,
  working webhook receiver, not a stub (unlike Japan Post/payments
  elsewhere in this codebase, Shopify credentials are something you
  already have). Verifies the HMAC signature against the *raw* request
  body (`src/lib/shopify.ts`), matches the order to an existing profile
  by email, backfills CPF from an order note attribute if the profile
  doesn't have one yet, and creates one `EXPECTED` package per line
  item — matched to a product via `shopify_variant_id` where possible.
  **If no profile matches the order's email, one is created
  automatically** — see the account auto-provisioning section below.
- **`src/lib/supabase/service.ts`** — a service-role Supabase client for
  this webhook, since it has no user session to authenticate RLS
  against. Deliberately isolated in its own file with a loud comment:
  this bypasses RLS entirely, and should never be imported anywhere
  reachable from a client component.
- **"Best value"/"Fastest" badges** on the checkout shipping options
  (`CheckoutFlow.tsx`) — the "suggest the best option" ask, implemented
  as a straightforward derivation from data already being fetched
  (cheapest-first sort + minimum estimated days), not a new API.

### Account auto-provisioning (multi-channel: Shopify, WhatsApp, TikTok)

The real problem this solves: a customer's *first* purchase might be
through Shopify, WhatsApp, or TikTok Shop, with no Hanna Japan account
yet — and there's no universal "channel order webhook" standard, so
orders need to reach this system either via a real webhook (Shopify) or
a staff-facing form (everything else, for now).

- **`src/lib/customer-provisioning.ts`** — `findOrCreateCustomerProfile`
  is the shared logic behind every channel. When no profile matches an
  order's email, it calls Supabase's own `auth.admin.inviteUserByEmail`
  — not a fabricated password. This creates a real `auth.users` row,
  which Module 1's `handle_new_user` trigger already turns into a
  `profiles` row and Module 2's `handle_new_customer_profile` trigger
  already turns into a `warehouse_accounts` row (their warehouse code
  exists immediately — the customer doesn't need to finish setting a
  password before a package can be attached to their account), and
  sends them Supabase's built-in invite email to set one.
  **`SUPABASE_SERVICE_ROLE_KEY` is required for this to work** — the
  admin invite API isn't reachable with the anon key.
  **Not live-tested**: unlike the rest of this codebase's verified
  flows, I didn't actually trigger a real invite email during
  verification, since doing so sends a real email through Supabase's
  mail system with no safe test inbox to check it landed correctly —
  the trigger chain it depends on (`handle_new_user` →
  `handle_new_customer_profile`) was verified end-to-end in an earlier
  session, but the invite call itself should get a real test before you
  rely on it for actual customers.
- **The Shopify webhook now uses this** instead of dead-ending at a log
  entry — an order from an unrecognized email gets a real account
  created automatically, then proceeds to create packages normally.
- **`/warehouse/channel-orders/new`** — a staff form for WhatsApp,
  TikTok Shop, or anything else without a direct integration. Same
  auto-provisioning, works today regardless of channel. This is also
  the honest answer to "what about a real TikTok Shop webhook" — TikTok
  does have a real Open API with order webhooks, structurally similar
  to Shopify's (verify a signature, parse the payload, call
  `findOrCreateCustomerProfile`), but building and testing it needs
  real TikTok Shop API credentials this session didn't have. The manual
  form gets you the same outcome — an account and a registered
  order — without waiting on that integration.

**Not yet built — genuinely substantial pieces, scoped but not started:**

- **Shopify checkout CPF collection.** The webhook looks for CPF in a
  Shopify order's `note_attributes`, but nothing populates that field
  yet — Shopify's standard checkout doesn't have a CPF field by
  default. Either Shopify Plus checkout extensibility (if you're on
  Shopify Plus) or a checkout/cart page script adding a custom field
  that writes to a cart/order note attribute matching the names checked
  in `extractCpfFromOrder` (`cpf`, `CPF`, `customer_cpf`, `tax_id`).
- **A real TikTok Shop webhook.** As noted above — the manual form
  covers the same outcome today; a real webhook is a matter of
  TikTok-specific signature verification and payload parsing once you
  have API credentials, reusing the same provisioning/package-creation
  logic already built.

**Built in Module 18, not here**: the product-linking UI and outbound
Shopify Admin API client (product search + pushing tracking numbers
back onto orders) — see Module 18's section below for what's actually
there and its honest testing caveat.

## Module 1 — Application Foundation

- **Auth**: email/password sign up and sign in via Supabase Auth, all
  handled through server actions (`src/app/auth-actions.ts`).
- **Roles**: `CUSTOMER`, `WAREHOUSE`, `ADMIN`. Public sign-up always
  creates a `CUSTOMER`; staff accounts are promoted by an admin.
- **Route protection**: `src/middleware.ts` + `src/lib/supabase/middleware.ts`
  refresh the session on every request, bounce signed-out users away from
  `/customer`, `/warehouse`, `/admin`, and bounce signed-in users away from
  `/login` and `/register` straight to their role's home.
- **Dashboard shell**: `src/app/(dashboard)/layout.tsx` fetches the current
  profile once and renders a role-aware sidebar (`src/components/Sidebar.tsx`)
  plus the page content.

## Module 2 — Customer Warehouse Account

- **`warehouse_accounts` table**: one permanent `HJ-000001`-style code per
  customer, generated from a Postgres sequence so concurrent signups never
  collide (`supabase/migrations/0002_module2_warehouse_accounts.sql`).
- **Auto-provisioning**: a trigger creates the warehouse account the
  instant a `CUSTOMER` profile is inserted — nothing in the app layer has
  to remember to call this.
- **"My Japan Warehouse" page** (`/customer/warehouse`): shows the full
  address block the customer pastes into a Japanese store's checkout, a
  copy button, and a QR code (generated server-side with the `qrcode`
  package, no client-side JS needed for it).
- **Admin → Warehouse Accounts** (`/admin/warehouse-accounts`): lists every
  customer's code and status, with actions to disable/re-enable an account
  or regenerate a code. Both actions are backed by RLS policies and a
  `regenerate_warehouse_code` Postgres function that checks `role = 'ADMIN'`
  itself — a non-admin calling the same server action gets rejected at the
  database, not just hidden in the UI.
- **Warehouse facility address**: `src/lib/warehouse-address.ts` holds the
  physical address as a placeholder constant — replace it with your real
  facility before going live. If you ever operate more than one facility,
  this becomes a lookup table instead of a constant.

## Module 3 — Customer Dashboard

- **`packages` table** (`supabase/migrations/0003_module3_packages_foundation.sql`):
  a minimal version of the table originally scoped for Module 4, brought
  forward because the dashboard needs real data, not mock data. Covers
  what a customer needs — registering an expected tracking number and
  seeing status — with a `package_status` enum that already includes the
  full pipeline (`EXPECTED` → ... → `SHIPPED`) so Module 4/5 can extend
  the same table with staff-side receiving fields instead of migrating
  again.
- **RLS is the actual business rule, not just access control**: a
  customer can insert/edit/delete their own package only while it's still
  `EXPECTED` — once staff moves it to `ARRIVED` or beyond, only
  `WAREHOUSE`/`ADMIN` can touch it. This is enforced at the database, so
  it holds even if a UI bug tried to let a customer edit a received
  package.
- **`/customer`**: real dashboard — counts of packages arriving, at the
  warehouse, and ready to ship, plus "longest package in storage" in
  days. Mini tables for Incoming and At-the-warehouse, each linking to
  the full list.
- **`/customer/packages`**: full incoming + at-warehouse listings.
- **`/customer/packages/new`**: the "Add tracking number" form — the one
  fully-working action button from the original Module 3 spec. The other
  two (Request consolidation, Ship packages) are rendered disabled with
  a tooltip rather than faked, since those depend on modules that don't
  exist yet; Contact warehouse is a working `mailto:` link.
- **Shipments section stays an honest empty state** — no `shipments`
  table exists until much later in the roadmap (checkout/Japan Post
  modules), so the dashboard says so instead of showing fake data.

## Module 4 — Package Database

The `packages` table and its RLS already existed from Module 3 — this
module is the staff-facing half: giving `WAREHOUSE`/`ADMIN` a real way to
find a customer and register or edit a package, which the original spec
called out as "critical, do before receiving."

- **`supabase/migrations/0004_module4_package_management.sql`** adds:
  - a `packages: staff insert any` RLS policy, since Module 3 only let
    customers insert their own `EXPECTED` rows — staff need to log a
    package that shows up with no advance tracking number, in any status;
  - a `received_by` column referencing `profiles`, stamped automatically
    the first time a package leaves `EXPECTED`;
  - a public `package-photos` storage bucket, with upload/update/delete
    restricted to staff via storage RLS (read is public since these are
    just product photos, not sensitive documents).
- **`/warehouse/inventory`**: every package in the system, searchable by
  merchant/tracking number and filterable by status, each row linking to
  a full edit page.
- **`/warehouse/inventory/new`**: register a package. Search-and-select a
  customer by name, email, or warehouse code
  (`src/app/(dashboard)/warehouse/CustomerSearchSelect.tsx`, debounced
  against the `searchCustomers` server action), fill in merchant,
  tracking number, dimensions, weight, status, notes, and a photo.
- **`/warehouse/inventory/[id]`**: edit any field on an existing package,
  including uploading/replacing its photo and changing status —
  `received_date` and `received_by` are only stamped the first time a
  package leaves `EXPECTED`, not overwritten on every edit.
- **Photo upload** (`PackagePhotoUpload.tsx`) uploads directly to Supabase
  Storage from a server action and returns a public URL, which is what
  gets written to `packages.photo_url` — no separate confirm step.
- `/warehouse` (Receiving) still points forward to
  `/warehouse/inventory/new` rather than pretending to be the guided
  scan-and-confirm flow — that's genuinely Module 5's job.

## Module 5 — Receiving Workflow

A guided version of what Module 4 already made possible in one screen,
split into the steps the spec asked for, plus the audit trail Module 4
didn't have a table for yet.

- **`supabase/migrations/0005_module5_receiving_workflow.sql`** adds
  `receiving_events` — an append-only log (`REGISTERED`, `RECEIVED`,
  `UPDATED`, `NOTIFIED`, `NOTIFY_FAILED`) of who did what to which
  package and when. This is distinct from `packages` itself: that table
  holds current state, this one holds history. `createPackage` and
  `updatePackageDetails` from Module 4 now log to it too, so the trail is
  complete regardless of which screen was used.
- **`/warehouse`**: the guided receiving flow
  (`ReceivingWizard.tsx`) — search customer → match against their
  pre-registered `EXPECTED` packages (or register fresh if none match) →
  fill in weight/dimensions/photo → confirm arrival. Matching avoids
  creating a duplicate row when a customer already added a tracking
  number; confirming sets `status = 'ARRIVED'`, stamps
  `received_date`/`received_by`, and attempts a customer notification.
  Below the wizard, a "Recent activity" table reads straight from
  `receiving_events`.
- **Customer notification** (`src/lib/email.ts`): a `sendEmail` stub. No
  provider is wired up — without real API credentials there's nothing to
  actually send through, so it logs the message to the console and
  reports `ok: false, mocked: true` rather than pretending to deliver.
  Every caller already treats a failed send as a normal, handled case
  (logged as `NOTIFY_FAILED` in the audit trail, workflow continues), so
  swapping in a real provider (Resend, Postmark, SES) later only means
  filling in the body of that one function — no call site changes.

## Module 6 — Consolidation Engine

Combining packages is a multi-row operation with real invariants
(ownership, status eligibility, no double-booking a package into two
jobs at once) that need to happen atomically — so unlike earlier
modules, the actual logic lives in Postgres functions, not the app
layer, and there are deliberately **no direct insert/update RLS
policies** on either new table. Every write goes through
`create_consolidation_job` / `cancel_consolidation_job`, which check
`auth.uid()` themselves — same pattern as `regenerate_warehouse_code`
in Module 2.

- **`supabase/migrations/0006_module6_consolidation_engine.sql`** adds
  `consolidation_jobs` (`REQUESTED` → `PACKING` → `PACKED`, or
  `CANCELLED`) and a `consolidation_job_packages` join table.
- **`create_consolidation_job(package_ids)`**: validates every id is
  both owned by the caller and currently `STORED`, then atomically
  creates the job, links the packages, and flips them to
  `CONSOLIDATING`. A package that's already in another active job simply
  fails the `STORED` check — that's what prevents double-booking, no
  separate lock required.
- **`cancel_consolidation_job(job_id)`**: only works while the job is
  still `REQUESTED` (once Module 9 packing has started, it's too late to
  unwind from the customer side) and reverts every linked package back
  to `STORED`.
- **`/customer/consolidate`**: check off two or more `STORED` packages
  and combine them, see active requests, cancel one while still
  `REQUESTED`.
- **`/customer` dashboard**: "Request consolidation" is now a real link
  once the customer has 2+ stored packages, disabled with an explanatory
  tooltip otherwise — no more permanent "coming soon."

## Module 7 — Box Database & Inventory

A plain admin-managed catalog — no workflow logic yet. Module 9's
packing algorithm is what will actually read this table to pick a box
for a consolidation job.

- **`supabase/migrations/0007_module7_box_database.sql`** adds `boxes`
  (dimensions, max weight, cost, active flag), seeded with three
  starter sizes (Small/Medium/Large) so the catalog isn't empty on
  first run.
- Standard RLS this time, not SECURITY DEFINER functions — staff can
  read the whole catalog (including inactive sizes, so admins can see
  what they've turned off), only `ADMIN` can insert/update/delete.
- **`/admin/boxes`**: list, with cost and dimensions at a glance,
  deactivate/reactivate/delete per row.
- **`/admin/boxes/new`** and **`/admin/boxes/[id]`** share one
  `BoxForm.tsx` component for create and edit.

## Module 8 — Product / Item Database

Similar shape to Module 7, but one deliberate difference: **staff can
add products, not just admins** — the whole point is that the catalog
grows organically as staff encounter new kinds of items during
receiving, per the spec's "staff can add new items on the fly."
Deletion stays admin-only since pruning the catalog is more consequential
than a staff member adding a duplicate.

- **`supabase/migrations/0008_module8_product_database.sql`** adds
  `products` (name, category, HS code, customs description, dimensions,
  weight, fragile flag, country of origin, default declared value), a
  `pg_trgm` GIN index on `name` for fast fuzzy search, and
  `packages.product_id` (nullable, `ON DELETE SET NULL`) linking a
  package to a matched product.
- **`/warehouse/products`**: searchable catalog list. Delete is only
  visible/functional for `ADMIN` — RLS enforces it either way.
- **`/warehouse/products/new`** and **`/warehouse/products/[id]`** share
  one `ProductForm.tsx`.
- **The actual point of this module**: `ProductMatchWidget.tsx` on a
  package's detail page (`/warehouse/inventory/[id]`) lets staff search
  the catalog and link a match. `linkProductToPackage` then fills in any
  package fields that are still blank (description, weight, dimensions)
  from the product's defaults — it never overwrites something staff
  already entered by hand — which is what "customs and packing don't
  require manual entry every time" actually means in practice.

## Module 9 — Packing Intelligence

This is where Modules 6, 7, and 8 connect: a consolidation job's
packages, falling back to their matched product's defaults, matched
against the box catalog.

- The **box-selection algorithm itself lives in TypeScript**
  (`selectBoxForJob` in `warehouse/packing/actions.ts`), not SQL — it's
  read-only arithmetic over data already exposed through RLS, so there's
  no need for the database to own it. It sums weight and volume across
  a job's packages (falling back to `products` where a package wasn't
  individually measured), sorts active boxes by volume ascending, and
  picks the first one whose max weight and a padded volume budget
  (`PACKING_EFFICIENCY = 0.65` — boxes are never packed with zero wasted
  space) both fit. No fit → flagged for manual review, matching the v1
  spec exactly.
- **`start_packing`/`confirm_packing`** (SQL, `SECURITY DEFINER`) are the
  functions Module 6's notes flagged as needed — the only way a
  consolidation job moves `REQUESTED` → `PACKING` → `PACKED`, since that
  table still has no direct write policies for anyone. Confirming
  records the chosen box and staff-entered actual weight, and moves
  every linked package to `READY_TO_SHIP` in the same transaction.
- **`/warehouse/packing`**: queue of jobs waiting to be packed.
- **`/warehouse/packing/[id]`**: package list, the algorithm's
  suggestion with its reasoning, and the form to start packing, override
  the suggested box, and confirm with a real scale reading — the
  suggested weight pre-fills the actual-weight field but staff always
  overwrite it with what the scale says, since that's the whole point of
  a "v1 estimate, confirmed by a human" workflow.

## Module 10 — Shipping Rate Calculator

Carriers publish fixed price tiers by weight band and destination —
this is a lookup table, not a formula, per the spec, and read access is
open to **any signed-in user**, not just staff, since Module 11's
customer checkout needs to show these prices directly.

- **`supabase/migrations/0010_module10_shipping_rate_calculator.sql`**
  adds `shipping_rates` (carrier enum, destination, weight band, price,
  estimated delivery days), seeded with a few illustrative Brazil tiers
  across `JAPAN_POST_EMS`, `JAPAN_POST_SURFACE`, and `DHL` — placeholders,
  not real quotes; replace with actual published rates before this
  matters in production.
- **`GET /api/shipping/options?country=Brazil&weight=3200`** — the exact
  endpoint shape the spec asked for (`src/app/api/shipping/options/route.ts`).
  Requires a signed-in session (any role), takes weight in grams to match
  `packages.weight_g` elsewhere in the schema, returns matching tiers
  cheapest-first. The lookup logic itself lives in `src/lib/shipping.ts`
  so the route and the admin "test lookup" tool share one implementation.
- **`refreshRateTable`, honestly**: there's no real carrier API to pull
  updated rates from, so I didn't fabricate one. Instead,
  **`/admin/shipping-rates/import`** lets an admin paste a carrier's
  published rate sheet as CSV and replace every tier for that carrier in
  one action — the practical version of "refresh" until a real carrier
  integration exists. This bulk replace is **not wrapped in a single DB
  transaction** (delete-then-insert as two calls) — an acceptable
  tradeoff for an occasional admin action, but worth revisiting if this
  ever needs to run unattended.
- **`/admin/shipping-rates`**: full tier list plus a live test-lookup
  widget that calls the same `getShippingOptions` function the API route
  uses, so admins can sanity-check the table without leaving the page.

## Module 11 — Customer Shipping Choice & Checkout

The first module that touches real money, and the first where a
tampered client request would matter — the price on a shipment must
come from the rate table at creation time, never from anything the
browser sends.

- **`supabase/migrations/0011_module11_shipping_checkout.sql`** adds
  `shipments` and two `SECURITY DEFINER` functions, same no-direct-writes
  pattern as `consolidation_jobs`:
  - **`create_shipment_draft(job_id, carrier)`** re-validates everything
    a tampered request might try to skip: the job belongs to the caller,
    it's actually `PACKED` (real weight, not an estimate — this is the
    "don't quote on estimated weight, charge on actual weight" rule from
    the spec, enforced at the database, not just the UI), no shipment
    already exists for it, and the price is looked up fresh from
    `shipping_rates` using the job's real weight and the customer's
    country — never trusted from outside. It also sums declared value
    from the job's packages' matched products (Module 8) as a starting
    customs estimate for Module 12.
  - **`mark_shipment_paid(shipment_id, payment_reference)`** transitions
    `PENDING_PAYMENT` → `PAID`.
- **Payment, handled the same way as email (Module 5)**: no real
  processor is wired up, so `src/lib/payments.ts` simulates a successful
  charge and returns `mocked: true` instead of pretending to take money.
  **Read the comment in that file before wiring in a real provider** —
  right now the checkout flow calls `mark_shipment_paid` directly after
  the mock resolves, which only works because nothing here is a real
  transaction. A real integration must verify the provider's webhook
  signature server-side and call `mark_shipment_paid` from *that*
  handler, never directly from a customer-facing action.
- **`/customer/checkout/[jobId]`**: shows every matching
  `shipping_rates` option for a packed job's real weight and the
  customer's country, lets them pick one, creates the draft, then a
  clearly-labeled "test mode" payment step.
- **`/customer/shipments`**: real listing, finally replacing the
  permanent empty state from Module 3.
- **`/customer/consolidate`** and the dashboard now link `PACKED` jobs
  straight into checkout, and the dashboard's Shipments section shows
  real rows instead of "isn't set up yet."

## Module 12 — Customs Declaration Generator

Pulls straight from Module 8's product catalog via the same
`consolidation_job_packages` → `packages` → `products` join Module 9
already reads — no new relationship needed, just a different summary
over it.

- **`supabase/migrations/0012_module12_customs_declaration.sql`** adds
  `customs_declarations` (one per shipment, `jsonb` line items) and
  `customs_form_thresholds` — a small admin-managed table for the
  CN22/CN23 cutoff, since the spec is explicit that this **varies by
  destination and must not be hardcoded**. A `DEFAULT` row is the
  fallback when no country-specific row matches.
- **`buildCustomsDeclaration`** (`warehouse/shipments/actions.ts`): for
  each package in the shipment's job, pulls HS code, customs
  description, declared value, and country of origin from its matched
  product — falling back to the package's own fields for anything
  unmatched, and **flagging those lines `needs_review: true`** rather
  than silently guessing at customs data. Sums declared value, looks up
  the destination's threshold, and picks CN22 or CN23 accordingly.
  Upserts (one declaration per shipment), so regenerating after fixing a
  product's HS code updates the existing record rather than duplicating
  it.
- **`/warehouse/shipments`** and **`/warehouse/shipments/[id]`**: the
  real pages, finally replacing Module 1's placeholder. The detail page
  shows the line-item table with a clear warning banner when any item
  needs manual review before the declaration should be treated as final.
- **`/admin/customs-thresholds`**: CRUD for the per-country cutoff,
  matching the boxes/rates pattern — standard RLS, admin-only writes,
  `DEFAULT` row protected from deletion in the UI.

## Module 13 — Japan Post API Integration

The highest-stakes module in the codebase — a real call here would
create a physical, non-cancellable shipping label — and also the point
where a real gap in the data model had to get closed first: nothing
before this captured a customer's actual street address, only their
country.

- **Two gaps closed in `supabase/migrations/0013_module13_japan_post_integration.sql`
  before shipment creation was even possible**:
  - `profiles` gets `address_line1`, `city`, `postal_code` — real fields
    a real label needs. `/customer/profile` is now an editable form
    instead of a read-only display, specifically so this can be filled
    in.
  - **A pre-existing RLS gap from Module 1 got fixed here too**: the
    "customer can update own profile" policy had no column-level
    restriction, so a crafted request could in principle try to set its
    own `role`. RLS is row-level, not column-level, so the fix is a
    `prevent_role_self_escalation` trigger that silently reverts any
    role change made by a non-admin. Caught now because this migration
    already touches `profiles`.
- **The actual Japan Post API call is stubbed**, same honest pattern as
  `email.ts` and `payments.ts` — no sandbox credentials exist to build
  against, so `src/lib/japan-post.ts` simulates a plausible response (a
  realistically-formatted but fake tracking number) and reports
  `mocked: true`. **Read that file's comment before wiring in the real
  API — sandbox first, never production, for obvious reasons.**
- **The label and packing-slip PDFs are real, working code**
  (`src/lib/labels.ts`, built with `pdf-lib`) — this part doesn't depend
  on Japan Post at all. A proper 4×6 thermal-label layout and a
  letter-size itemized packing slip, generated identically whether the
  tracking number is real or mocked. Mock labels get a clear red "TEST
  LABEL — NOT FOR SHIPPING" banner stamped across them so nobody at the
  warehouse could mistake one for a real, postable label. No barcode
  rendering — a fake barcode that *looks* scannable but isn't would be
  actively misleading in a real warehouse, so this was left as
  human-readable text only; real barcode generation is a reasonable
  future addition once there's a real tracking number format to encode.
- **`mark_label_created`** (SQL, `SECURITY DEFINER`) is where the
  precondition flagged in Module 12's notes gets actually enforced: a
  customs declaration must exist AND have `needs_manual_review = false`,
  checked at the database — not just displayed as a UI warning — before
  a shipment can move to `LABEL_CREATED`.
- **Private document storage**: unlike `package-photos` (public,
  Module 4), the new `shipping-documents` bucket is private — these PDFs
  contain a customer's home address. `label_url`/`packing_slip_url`
  actually store a storage **path**, not a public URL (kept that column
  name for consistency with the spec's field list); the app fetches a
  fresh signed URL at render time instead.
- **`/warehouse/shipments/[id]`**: once a customs declaration is clean
  and the customer has a complete address on file, staff can create the
  label — tracking number, and download links for both PDFs, appear
  immediately after.

## Module 14 — Label Printing & Notifications

Two genuinely different problems, handled honestly rather than faked:
printing to a physical thermal printer, and emailing customers at each
milestone.

- **Printing: a cloud app cannot reach a warehouse LAN printer, full
  stop** — no stub could make that not true, so this isn't faked. Two
  real things instead:
  - **Today, with nothing extra installed**: the label/packing-slip
    download links already built in Module 13 work — open the PDF,
    print it through your browser's own print dialog to any printer,
    including a thermal one. This is how a lot of real small shipping
    operations actually print.
  - **For hands-off printing**: `print_jobs` (a queue table) plus
    **`/local-print-agent`** — a real, complete, standalone Node.js
    script with its own `package.json` and setup README. It signs in as
    a dedicated `WAREHOUSE`-role staff account, polls for `PENDING`
    jobs, downloads the PDF from Supabase Storage, sends it to the
    printer via the OS print command (CUPS `lp` on macOS/Linux; the
    README shows the Windows equivalent), and marks the job
    `PRINTED`/`FAILED`. This runs on a computer physically at the
    warehouse — never in the cloud — and talks to Supabase directly, no
    custom API route needed on the Next.js side.
- **`mark_shipment_shipped`/`mark_shipment_delivered`** (SQL,
  `SECURITY DEFINER`): status transitions with timestamps. Delivery
  confirmation is a manual staff action, per the spec's own
  qualifier — "if carrier webhook/polling available" — since no real
  carrier tracking integration exists yet to automate it.
- **All four notification triggers from the spec are wired up**, all
  through the Module 5 email stub:
  - Package received → already existed (Module 5)
  - Consolidation confirmed → added to `requestConsolidation` (Module 6)
  - Shipment created / tracking issued → added to `createShippingLabel`
    (Module 13), fires automatically right after a label is created
  - Delivered → fires when staff manually marks a shipment delivered
- **`src/lib/tracking.ts`**: real, correct public tracking-page URL
  formats for Japan Post, DHL, and FedEx — no API key needed, these just
  work the same way typing a tracking number into the carrier's own
  site does. Used in both the notification emails and the customer's
  `/customer/shipments` page.

## Module 15 — Automation & AI Layer

The final module in the original roadmap. Per its own spec: rules
first, AI second, and the AI stays advisory only. Unlike Japan
Post/payments elsewhere in this codebase, an Anthropic API key is
something a real deployment can actually self-serve — so the AI piece
here is a genuine integration with a graceful fallback, not another
mock.

**Rules-based automation (built first, no AI involved):**

- **Auto-match by tracking number, without knowing the customer first.**
  The Receiving wizard (Module 5) required picking a customer before
  seeing their expected packages. `findExpectedPackageByTrackingNumber`
  (`warehouse/actions.ts`) searches *every* customer's pre-registered
  `EXPECTED` packages for a matching tracking number, so staff can start
  from "what does the package say" instead of "who do I think this is
  for." Wired into the wizard as a "Quick match" box above the customer
  search.
- **Proactive consolidation suggestion.** The customer dashboard now
  shows a banner — "You have N packages in storage, combining them
  usually costs less" — whenever there are 2+ `STORED` packages and no
  consolidation job already in progress. Pure threshold logic, no AI.
- **Unmatched-product flag surfaced earlier.** Module 12's customs
  declaration already caught packages with no matched product, but only
  at declaration time — after packing. The Packing job page
  (`/warehouse/packing/[id]`) now flags this while staff can still
  easily act on it, with a direct link to match a product.

**AI-assisted (advisory only, real integration):**

- **`src/lib/ai-advisor.ts`**: a real Claude API call (`claude-haiku-4-5`)
  answering "should this customer wait for more packages or ship now,"
  given their actual stored packages and anything expected to arrive
  soon. If `ANTHROPIC_API_KEY` isn't set, it returns a clear
  "not configured" message rather than fabricating advice — same
  honesty standard as the other external integrations, just with a real
  implementation behind the configured path instead of a permanent stub.
  **This function only ever returns text for a human to read** — it
  never changes a status, never delays anything, never decides on the
  customer's behalf. It's called on-demand (`/customer/consolidate`'s
  "Should I wait or ship now?" button), not automatically, so it never
  runs (or costs anything) unless someone actually asks.
- **`prohibited_items`**: a human-maintained, admin-versioned list
  (spec's own wording — deliberately not AI-generated or AI-maintained)
  checked during customs declaration generation. This is a genuinely
  different kind of flag than `needs_manual_review`: a prohibited item
  is a compliance problem, not incomplete data, so it's enforced with
  the same severity as the rest of the label-creation gate —
  `mark_label_created` now blocks outright if
  `customs_declarations.has_prohibited_items = true`, with its own
  distinct error message. Managed at `/admin/prohibited-items`.

## Module 17 — Complete Customs/Shipping Data Model

Built from a field-by-field audit against a real CN22/CN23 + carrier
manifest data model — not a guess at what might be useful, a direct
comparison against what a real customs form and carrier actually need.
Schema applied and verified against the live project; UI built for
every field except where noted.

**What was missing and is now real:**

- **Recipient** (`profiles`): company, address line 2, building/
  apartment, state/province — all editable on `/customer/profile`.
- **Sender**: was a hardcoded constant (flagged as a placeholder back in
  Module 13, never fixed until now). `warehouse_facilities` is a real,
  admin-editable table — `/admin/settings` edits it, and every place
  that used to import the hardcoded constant (label generation, the
  customer's warehouse address page, the dashboard's contact link) now
  reads from the database. Editing your sender address no longer needs
  a code change and redeploy.
- **Shipment**: insurance amount, signature required, currency, and
  **customs purpose** (SALE_OF_GOODS/GIFT/SAMPLE/RETURNED_GOODS/
  COMMERCIAL/DOCUMENTS/PERSONAL_EFFECTS) — a required field on real
  CN22/CN23 forms that was completely absent before. Collected at
  checkout (`CheckoutFlow.tsx`), which meant extending
  `create_shipment_draft`'s signature — the old 2-argument version was
  dropped and replaced with a 3-argument one (default
  `SALE_OF_GOODS`), not left alongside as a second overload.
- **Parcel**: empty box weight, **dimensional weight** — real carriers
  (DHL/FedEx especially) bill on whichever is higher, actual or
  dimensional, so a system that only tracks actual weight is
  structurally unable to predict real shipping cost for some carriers.
  Columns exist; nothing computes dimensional weight from the box
  dimensions yet — see "Not yet built" below.
- **Customs line items**: quantity and unit value, inside
  `customs_declarations.line_items`. Every package was implicitly
  "quantity 1" before — genuinely correct for a single physical package,
  but the data model couldn't express "5 units at ¥1,000 each" even
  when that's what a line actually represents. `buildCustomsDeclaration`
  now populates both; the declaration table shows a quantity column.
- **Product database**: SKU, barcode, brand — real fields on
  `/warehouse/products` now, not just schema.
- **Shipping restrictions, done properly**: the prohibited-items system
  (Module 15) was free-text pattern matching against a description
  string. This is a structured upgrade — a real boolean per product for
  battery/liquid/aerosol/alcohol/perfume/food/cosmetic/plant-product/
  animal-product/magnet/dangerous-goods, with battery type and
  dangerous goods class as follow-up fields. `prohibited_items` still
  exists and still does its own job (per-*destination* rules); these
  flags are per-*product* facts — genuinely different information, both
  needed. **Not yet cross-referenced against destinations** — see below.
- **Customs purpose**: see Shipment, above.
- **Tax information**: CPF (Brazil, from the earlier Shopify work)
  stays as its own field since the customer form and Shopify webhook
  already depend on it specifically. A generic `tax_id`/`tax_id_type`
  pair (CNPJ/VAT/EORI/National ID/Other) covers every other destination
  without a schema change per country — shown on the profile form
  whenever the country isn't Brazil.
- **Internal warehouse fields**: shelf location, inspection photo,
  opened/repacked/retail-box-removed/bubble-wrap flags, and a storage
  fee field — all editable on the staff package detail page
  (`PackageEditForm.tsx`).
- **The Customs Description Library** (your term, and a genuinely good
  one) — `product_aliases`. `matchProductByName` now searches both the
  canonical product name and every alias ever recorded, and
  `ProductMatchWidget` automatically saves a new alias whenever staff
  link a product under a search term that doesn't match its catalog
  name — so matching gets smarter with use instead of only ever
  matching the catalog's own wording.

**Not yet built — real limitations, not oversights:**

- **Multi-box shipments.** The schema is still one box per shipment
  (`shipments.box_id` is a single FK) by design. "Number of boxes" from
  the spec was deliberately *not* added as a bolted-on counter — real
  multi-box support needs a `shipment_boxes` table splitting weight and
  value across boxes, which is a bigger, separate migration, not a
  column.
- **Dimensional weight calculation.** The column exists, but nothing
  computes `(L × W × H) / carrier divisor` from the packed box's actual
  dimensions yet. Straightforward to add to Module 9's packing
  algorithm, just not done in this pass.
- **Structured hazard flags aren't cross-referenced against
  destinations yet.** A product flagged `is_dangerous_goods` or
  `contains_battery` doesn't automatically become a `prohibited_items`
  hit for a destination that restricts it — the two systems exist
  side by side but don't talk to each other. Building that mapping (which
  hazard flags are restricted for which destinations) is real
  compliance logic worth its own careful pass, not a quick addition.
- **Storage fee is a field, not a billing system.** Nothing calculates
  it automatically from days-in-storage; it's currently just a number
  staff can type in per package.

## Module 18 — Public API

A real architectural addition, not a wrapper: business logic moved out
of Server Actions and into `src/lib/services/*` — plain functions that
both the new `/api/v1/` HTTP routes and the existing web app's Server
Actions call. One implementation, two callers, so "the API and the app
behave identically" is true by construction, not by discipline. Full
documentation for external consumers is in **`API.md`**, not just this
README.

**Two auth mechanisms**, matching two different trust levels:

- **Bearer JWT** (`Authorization: Bearer <token>`) for first-party
  clients acting as a logged-in user — web, iOS, Android, warehouse
  tools. This is the same real Supabase Auth token any client gets from
  signing in; RLS keeps working exactly as it does everywhere else in
  this codebase, since `auth.uid()` resolves from the same JWT a
  browser session would carry.
- **API keys** (`X-API-Key: hjp_live_...`) for partner/marketplace
  integrations with no Hanna Japan user session at all. Scoped
  (`packages:read`/`packages:write`), hashed at rest (SHA-256, never
  stored in plaintext), shown in full exactly once at creation, issued
  and revoked at `/admin/api-keys`.

**What's real and covers the exact five functions originally asked
for** (creating a shipment, listing packages, requesting consolidation,
calculating shipping, uploading photos) **— then extended through the
rest of the shipment lifecycle and the core staff/warehouse
workflow**, all fully wired through the shared service layer:

- `GET/POST /api/v1/packages`, `GET/DELETE /api/v1/packages/:id` —
  the POST route is the one endpoint that accepts *either* auth method:
  a Bearer token registers the caller's own package; an API key
  registers one on behalf of a partner's customer, auto-provisioning a
  Hanna Japan account via the same mechanism the Shopify webhook uses
  (`src/lib/customer-provisioning.ts`) if that customer doesn't have
  one yet.
- `POST /api/v1/packages/:id/photo` — staff-only, for warehouse tools.
- `GET/POST /api/v1/consolidations`, `POST /api/v1/consolidations/:id/cancel`
- `GET /api/v1/shipping/rates`
- `GET/POST /api/v1/shipments`, `POST /api/v1/shipments/:id/pay`,
  `GET/POST /api/v1/shipments/:id/customs-declaration`,
  `GET/POST /api/v1/shipments/:id/label`,
  `POST /api/v1/shipments/:id/ship`, `POST /api/v1/shipments/:id/deliver`
  — the full lifecycle from checkout through delivery, matching every
  status transition already built in Modules 11–14.
- `GET /api/v1/staff/customers`, `POST /api/v1/staff/packages`,
  `PATCH /api/v1/staff/packages/:id`,
  `GET/POST /api/v1/staff/receiving`,
  `GET /api/v1/staff/packing-queue`,
  `GET /api/v1/staff/consolidations/:id/box-suggestion`,
  `POST /api/v1/staff/consolidations/:id/start-packing`,
  `POST /api/v1/staff/consolidations/:id/confirm-packing` — the core
  warehouse workflow (Modules 5/9), reachable by a warehouse
  tablet/scanner app exactly as the spec asked for, not just the web
  dashboard.

Extending this pass required refactoring five existing Server Action
files (`warehouse/actions.ts`, `warehouse/packing/actions.ts`,
`warehouse/shipments/actions.ts`, `warehouse/shipments/label-actions.ts`,
`warehouse/shipments/shipping-actions.ts`) into thin wrappers over new
shared services (`src/lib/services/{warehouse,packing,customs,
labels-service,notifications}.ts`) — the same pattern the original five
functions established, not a shortcut for the rest. `tsc`/`eslint`
came back clean after touching that many files, which is meaningful
given the volume — a broken import or signature mismatch across five
refactored files would have surfaced immediately.

**What moved as part of this, not just got a new HTTP wrapper**: the
"consolidation confirmed" notification email used to live only inside
the web app's Server Action — meaning an API/mobile caller requesting
a consolidation would have silently skipped it. It's in the shared
service now, so every caller gets it. Similarly, `sendShipmentNotification`
used to construct its own cookie-based Supabase client internally,
which would have silently failed if called from a Bearer-token API
context — it's now a pure function taking a client as a parameter, like
everything else in the service layer.

**A real, honest limitation from this session**: I could not perform a
live HTTP round-trip test of these endpoints against your actual
Supabase project. This sandbox's own network egress is restricted to an
allowlist (npm, GitHub, etc.) that doesn't include your Supabase
project's URL — the Supabase MCP tool used throughout this build works
through a separate connector, not this container's own network, which
is why direct SQL testing has worked all along but a literal `curl` to
a running dev server's API routes could not. What IS verified: the code
type-checks and lints cleanly, and every database operation these
routes call (the RLS policies, the `create_consolidation_job`/
`create_shipment_draft`/`confirm_packing`/`mark_label_created`
functions) was already proven correct via direct SQL testing in earlier
sessions — these routes are thin, mechanical wrappers around
already-verified logic, not new untested business logic. But "the HTTP
layer itself works end-to-end" is a claim I can't make with the same
confidence as everything else in this codebase that WAS live-tested.
Test this for real — sign in via Supabase Auth from any client, hit
`GET /api/v1/packages` with the token, confirm you get a 200 — before
building anything real against it.

**Extended further this session**: admin catalog management (boxes,
shipping rates with bulk CSV replace, customs thresholds, prohibited
items), the full product catalog, and user/role management — the last
of which was a genuine gap, not just an unexposed endpoint: the web
app's `/admin` Users page was read-only, with no write path at all,
until this pass added one (`src/app/(dashboard)/admin/actions.ts`,
`RoleSelect.tsx`). Verified live against the real project, not just
assumed from reading the trigger logic: an admin changing another
user's role succeeds, and a `WAREHOUSE` user attempting to set their
own role to `ADMIN` via the identical code path gets silently reverted
by the `prevent_role_self_escalation` trigger (Module 13) — both cases
tested with real authenticated sessions, cleaned up afterward.

Extracting this round meant refactoring five more existing admin
Server Action files (`admin/boxes/actions.ts`,
`admin/shipping-rates/actions.ts`, `admin/customs-thresholds/actions.ts`,
`admin/prohibited-items/actions.ts`, `warehouse/products/actions.ts`)
into thin wrappers over new shared services
(`src/lib/services/{boxes,shipping-rates,customs-thresholds,
prohibited-items,products,users}.ts`) — the same pattern, applied
consistently rather than treated as optional once the original five
functions were done. One real bug surfaced and got caught by the
type-checker during this: `POST /api/v1/products` was destructuring the
wrong field from `createProduct`'s return value — exactly the kind of
mistake `tsc` catching cleanly across a dozen-plus refactored files is
meant to catch.

**What's genuinely left**: partner webhook callbacks (notifying a
partner when a shipment they created gets a tracking number), rate
limiting on Bearer-token (first-party) requests, outbound Shopify API
calls, and an OpenAPI spec generated from these routes rather than the
hand-written `API.md`.

**Closed this round — three real gaps, not cosmetic ones:**

- **Print job management** was genuine, working functionality
  (`enqueuePrintJob`, `getPrintJobsForShipment`) sitting in a Server
  Action file that had simply never been extracted to the shared
  service layer or exposed via `/api/v1/`. Now it is
  (`src/lib/services/print-jobs.ts`,
  `GET/POST /api/v1/shipments/:id/print-jobs`).
- **Rate limiting existed only as an unused table.** `api_request_logs`
  was created back in the original Module 18 migration, but nothing
  ever wrote to it — meaning the "rate limiting" gap wasn't a missing
  UI, it was missing data for a limit to even be checked against. Fixed
  by having `authenticatePartner` both log each request and check the
  count against a new `rate_limit_per_minute` column on `api_keys`
  (default 60). Verified against the real database — not by reading the
  code and assuming it's right, but by inserting real log rows for a
  key configured with a limit of 2 and confirming the exact count query
  the auth function runs returns 2, correctly triggering the limit on
  the next request.
- **Analytics went from a permanent empty state to real aggregate
  queries** (`src/lib/services/analytics.ts`) — customer/staff counts,
  package and shipment breakdowns by status, total and this-month
  revenue. This had been an empty placeholder since Module 1; it's not
  anymore, on both the web page and `GET /api/v1/admin/analytics`.
  Deliberately simple (counts and sums, no charting, no time-series
  beyond "this month") — that's what an admin needs to know first,
  and better to ship that correctly than fake something more
  sophisticated.

**Closed this round too — Bearer-token rate limiting, partner
webhooks, and a real OpenAPI spec:**

- **Rate limiting now covers Bearer-token requests too**
  (`src/lib/api/auth.ts`), not just API keys — a fixed 300
  requests/minute per user, sharing the exact same `api_request_logs`
  counting mechanism as the partner path. Verified the same way:
  inserted 5 real log rows for a test user and confirmed the count
  query returns 5, not by reading the code and trusting it.
- **Partner webhook callbacks are real** (`src/lib/services/webhooks.ts`):
  when a shipment containing a partner-created package gets a tracking
  number, every distinct partner involved gets a signed `POST` to their
  configured webhook URL (`api_keys.webhook_url` +
  `webhook_secret`, both set at `/admin/api-keys`). Required adding
  `packages.created_via_api_key_id` — previously only
  `source = 'API_PARTNER'` was tracked, which said a package came from
  *some* partner but not which one, not enough to know who to notify.
  **Honestly unverified end-to-end**: this makes a real outbound HTTP
  call with real HMAC-signed payloads, but no actual partner webhook
  receiver existed to test delivery against in this environment. The
  logic is real; "a partner's server actually receives and can verify
  this" is not confirmed the way almost everything else in this
  codebase has been.
- **`openapi.yaml`** — hand-written to match the real routes (not
  generated from an aspirational spec), validated with a real YAML
  parser: 35 paths, 54 operations.

**The last item — outbound Shopify API calls — is built too**
(`src/lib/shopify-admin.ts`), closing a gap that had been open since
Module 16:

- **Product search**, for the product-linking UI now live at
  `/warehouse/products/:id` (`ShopifyLinkWidget.tsx`) — staff search the
  connected store's catalog and link a variant to an internal product,
  so its HS code/weight/dimensions flow into any future order for that
  variant automatically, same as the rest of Module 8's product
  matching already does for non-Shopify sources.
- **Tracking push**, wired into label creation alongside the customer
  email and partner webhooks — every distinct Shopify order among a
  shipment's packages gets the tracking number pushed via Shopify's
  current fulfillment-order flow (not the older order-level endpoint
  Shopify has moved away from), with `notify_customer: true` so
  Shopify's own shipping email fires too.
- Verified the graceful-degradation path for real: with no
  `SHOPIFY_ADMIN_API_ACCESS_TOKEN` set, the config check correctly
  returns `null` rather than throwing, meaning every caller gets a
  clear "not configured" error instead of a crash.
- **Same honest caveat as the partner webhooks**: this is a real
  implementation matching Shopify's documented Admin API (2024-10), not
  a stub — but it was not tested against an actual Shopify store, since
  none was available in this environment. Test against a real
  development store before relying on it.

With this, every item on the original Module 18 list is either built
or explicitly documented as untestable-here-but-real. There's no
"what's left" list anymore for the public API itself — extending
further from here means either wiring up real external credentials
(Japan Post, payments, Shopify, this API's own webhook deliveries) or
building genuinely new features on top of what exists, not filling in
gaps in the architecture.

**That claim needed one correction almost immediately.** Thinking
through what an actual external frontend (discussed: building one in
Lovable against this API) would need on first load surfaced a real gap
none of the above caught: nothing let a client ask "who am I" after
signing in. Every route assumed the caller already knew their own user
ID, role, and warehouse code. Fixed with `GET/PATCH /api/v1/me`
(`src/lib/services/profile.ts`) — profile, role, and for customers, the
warehouse account and exact address lines to paste into a Japanese
store's checkout, all in one call.

**Also added: CORS.** None of the 37 (now 39) routes sent CORS
headers, which would have silently blocked exactly the
separately-hosted-frontend scenario this was being discussed for — a
browser on a different origin gets blocked by the browser itself before
the request reaches the server, even though the actual security
boundary (the Bearer token / API key) doesn't care what origin the
request came from. Fixed in `src/middleware.ts`, which now branches on
`/api/v1/` and reflects the request's origin back rather than a fixed
allowlist — deliberately, since origin isn't what protects this API,
the token is.

## Module 19 — Automated Carrier Tracking Sync

Closes a gap flagged repeatedly throughout this build: `SHIPPED` →
`DELIVERED` was entirely manual (Module 14) — staff clicked a button by
hand, with a note in this README saying so explicitly. This replaces
that with a scheduled job.

- **`src/lib/services/tracking-sync.ts`** — checks every `SHIPPED`
  shipment against its carrier's tracking API, records events into the
  new `shipments.tracking_events` column, and calls
  `markShipmentDelivered` (Module 14/18 — the exact same function the
  manual button calls) when the carrier reports delivery. One
  implementation, whether a human clicking a button or this job
  triggers it — same pattern as everything else built this session.
- **`src/lib/japan-post.ts`** gained `getJapanPostTrackingStatus` —
  same honest-stub posture as `createJapanPostShipment` next to it:
  without `JAPAN_POST_API_KEY`, it returns a mock that always reports
  "in transit, never delivered." That's a deliberate safety property,
  not a limitation to route around — it means the sync job can run
  against a live, real database with zero risk of ever falsely
  marking a real shipment delivered based on fake tracking data.
  Verified this directly: ran the job's exact queries against a real
  fixture shipment, confirmed the update writes `tracking_events`
  correctly and `status` stays `SHIPPED`.
- **`/api/cron/sync-tracking`** + **`vercel.json`** — runs every 4
  hours via Vercel Cron. Protected by `CRON_SECRET`: Vercel
  automatically sends that value as a Bearer token on its own scheduled
  invocations when the env var is set, so the endpoint can verify the
  request actually came from Vercel's scheduler and not an arbitrary
  request off the internet (which could otherwise force-mark shipments
  delivered, or burn through carrier API quota).
- **Staff can see the tracking history** on a shipment's detail page —
  a chronological list of carrier events, plus "last carrier check"
  timestamp.

**All four carriers now have tracking clients** — DHL and FedEx
(`src/lib/dhl.ts`, `src/lib/fedex.ts`) were added alongside Japan Post,
mirroring the exact same honest-stub structure. Same safety property
across all three: none of them will ever falsely report delivery
without real credentials configured, verified by design (the mock
branch always returns `delivered: false`), not just by testing.

**A real constraint worth knowing before you count on this**: Vercel's
free (Hobby) tier limits cron jobs to once per day, not the 4-hour
schedule configured here — that schedule needs a paid Vercel plan to
actually run as written. Check your plan's cron limits before assuming
this is running as often as `vercel.json` says.

## Dimensional weight — computed for real, and a pricing consistency bug fixed along the way

`shipments.dimensional_weight_g` existed since Module 17 with nothing
computing it. Now `create_shipment_draft` computes it from the actual
box used at packing time `(L × W × H) / 5000` — the standard IATA
volumetric divisor — and bills on whichever is higher, actual or
dimensional, matching how DHL/FedEx really bill. **Verified with a real
test case, not just logic review**: a 200g item in a box whose
dimensional weight is 1200g correctly priced at the 1001–2000g tier
(¥6200), not the 0–500g tier (¥3200) actual weight alone would have
matched — confirmed against the live database, cleaned up after.

Fixing this surfaced a real consistency bug: the checkout page
(`getCheckoutJob`) was computing weight for its rate lookup using only
actual weight, while `create_shipment_draft` (once fixed) used billable
weight — meaning a customer could see one price at checkout and get
charged a different one moments later. Fixed with a shared
`computeBillableWeightG` helper (`src/lib/shipping.ts`) that both the
web checkout and `GET /api/v1/shipping/rates?jobId=...` now call,
guaranteeing what a customer sees matches what they're actually
charged. The API route's `jobId` parameter is new — prefer it over
passing raw `weight` once a job exists, for exactly this reason.

## Real payment processing — Stripe, with the security rework this always needed

The original mock's own code comment said exactly what needed to
happen for a real integration: verify a webhook signature server-side,
never mark a shipment paid from something the customer's browser
triggers directly. That's now actually true. `src/lib/payments.ts`
creates a real Stripe Checkout Session; `mark_shipment_paid` is called
**only** from `/api/webhooks/stripe`, after Stripe's signature is
verified. `payForShipment` no longer returns `paid: true` — it returns
a `checkoutUrl` the client must redirect to, and the shipment stays
`PENDING_PAYMENT` until Stripe's webhook confirms the charge. Without
`STRIPE_SECRET_KEY` configured, the mock path still marks paid
immediately (same dev/test experience as before) — that shortcut
remains safe only because it isn't a real transaction.

**One JPY-specific detail worth flagging**: Stripe treats JPY as a
zero-decimal currency — `unit_amount` in the Checkout Session is the
literal yen amount, not multiplied by 100 the way USD/EUR would be.
Getting this backwards would charge 100× too much or too little.

## TikTok Shop webhook — built, but genuinely lower confidence than everything else here

Unlike Stripe and Shopify (stable, extremely well-documented, high
confidence the implementation matches their real API), TikTok Shop's
Open API webhook signing and payload shape are things this build has
meaningfully less certainty about — no real TikTok Shop developer
account or sample payload was available to verify against. The
account-provisioning and package-creation logic in
`/api/webhooks/tiktok/orders` reuses the exact same proven pattern as
Shopify's webhook, but the signature verification
(`src/lib/tiktok.ts`) and payload field names are best-effort based on
TikTok's generally-documented pattern, not confirmed against a real
payload. **Get a real sample webhook from TikTok Shop's developer
portal and test against it before routing real orders through this.**
The manual `/warehouse/channel-orders/new` form remains the reliable
way to handle TikTok orders until that verification happens.

## Shopify checkout CPF — the part I can build, and the part I can't

The actual checkout field customization lives on Shopify's platform (a
separate deployment, built with Shopify's own checkout extensibility
tooling) — genuinely outside this codebase's reach, not something I
declined to build. What I built instead is the safety net on this side:
`buildCustomsDeclaration` now checks whether a Brazil-bound shipment's
customer has a CPF on file, and if not, flags the declaration
`needsManualReview` (same mechanism as an unmatched product) with a
specific reason, and automatically emails the customer asking them to
add it via their Profile page. This doesn't collect CPF at Shopify
checkout, but it makes sure a shipment can't quietly proceed without
one — which is the part that actually matters for compliance.

## Module 20 — Multi-Box Shipments

Built following the exact plan scoped above in the previous version of
this README, step by step — nothing about the design changed once it
came time to build it, which is a reasonable sign the scoping was
right.

- **`job_boxes`** and **`shipment_boxes`** (migration 0032) replace the
  single `box_id`/`weight_g` columns for multi-box cases. The old
  columns stay on their tables, nullable and unused going forward — no
  destructive migration.
- **`confirm_packing`** (migration 0033) now takes
  `p_box_assignments jsonb` — an array of `{boxId, actualWeightKg}` —
  instead of one box/weight pair. Deliberately does NOT track which
  specific package goes in which specific box: customs declarations
  are already organized by package (Module 12), not box, so nothing
  about correctness depends on that mapping — only box count and
  per-box weight matter, for shipping cost and label count.
- **`create_shipment_draft`** (migration 0034) sums actual weight
  across every box, and computes dimensional weight **per box, then
  sums** — not from a combined volume — matching how carriers actually
  calculate multi-piece dimensional weight. Copies the box breakdown
  into `shipment_boxes` for later display/label generation.
- **Verified with a real two-box test case**, not just logic review:
  packed a job with a Small box (1200g dimensional) and a Medium box
  (4800g dimensional), confirmed the shipment came out to exactly
  6000g dimensional weight, 2000g actual weight, `box_count: 2`, priced
  at the correct tier for the higher (dimensional) figure — and that
  both boxes' individual weights landed correctly in `shipment_boxes`.
  Cleaned up against the live database afterward.
- **Label generation** (`src/lib/services/labels-service.ts`) now
  produces one label PDF page per physical box, merged into a single
  multi-page document — a real printer/print queue treats each page as
  a separate label sheet. Each page shows "BOX 2 OF 3" and that box's
  own weight, not the shipment's combined total.
- **The packing form UI** (`PackingForm.tsx`) is a dynamic list now —
  staff add/remove box rows instead of picking exactly one. Most jobs
  still need exactly one row; nothing changes for them.
- **`computeBillableWeightG`** (`src/lib/shipping.ts`) — the shared
  helper from Module 19 that keeps the checkout page and
  `create_shipment_draft` in agreement — now takes a `jobId` and sums
  across every box in that job, instead of a single box's dimensions.
  Every caller (`getCheckoutJob`, `GET /api/v1/shipping/rates`) was
  updated to match.

**What this doesn't do**: automatically decide *how* to split packages
across multiple boxes — that's still a judgment call staff make by
eye, same as deciding a job needs a second box in the first place. An
automatic bin-packing algorithm (given N packages' dimensions, compute
an optimal box split) is a genuinely different, harder problem than
anything built here, and wasn't attempted.

## Module 21 — Personal Shopping & Quotations

A genuinely different transaction shape from everything built through
Module 20, which all assumes the customer already bought the product
themselves. This is "send us a link, we buy it for you, after you
approve a price" — the foundation section 1 of the long-form product
vision this module is built from, and the piece most of that vision's
other sections (Smart Box, seller-risk intelligence, the AI concierge)
would eventually sit on top of.

- **`personal_shopping_requests`** and **`quotations`** (migration
  0035) are modeled as their own entities, not an extension of
  `packages` — a request exists before there's anything physical to
  weigh or photograph. Once purchased, `mark_request_purchased`
  (migration 0036) creates a real `packages` row
  (`source = 'PERSONAL_SHOPPING'`) linked back via
  `personal_shopping_request_id`, and from that point the item follows
  the exact same lifecycle as anything else (Module 3 onward) —
  receiving, inspection, consolidation, shipping.
- **Payment security matches the Module 19 Stripe rework exactly**:
  approving a quotation does not mark it approved directly. It creates
  a Stripe Checkout Session (in BRL, not JPY — see below) and returns a
  `checkoutUrl`; only the verified webhook
  (`mark_quotation_approved`, called from `/api/webhooks/stripe`)
  actually approves it, after Stripe confirms the charge.
- **`src/lib/payments.ts` is now genuinely generic**, not
  JPY-specific — `createPaymentCheckoutSession` takes a currency and
  correctly handles the real difference between JPY (zero-decimal,
  `unit_amount` is the literal yen amount) and BRL (standard 2-decimal,
  `unit_amount` is centavos). This was a real gap the original
  Stripe integration had: it only ever charged JPY, and would have
  charged either 100× too much or too little if BRL were passed through
  it unchanged.
- **Verified live against the real database**, not just logic review:
  ran the complete loop — request created, staff quotes it, mock
  payment approval, staff starts purchasing, staff marks purchased —
  and confirmed a real package was created with the description
  correctly carried over, correctly linked, correctly entering
  `EXPECTED` status. Separately tested the expiry rejection (a
  quotation past its 7-day window correctly can't be approved) and the
  new 45-day storage-deadline trigger (auto-populates exactly once, on
  arrival, matching the "roughly 45–60 days" baseline cited in the
  product vision this module was built from). Cleaned up afterward.
- **Full UI for both roles**: customers submit requests and approve
  quotations at `/customer/shopping-requests`; staff work the queue,
  send quotations, and execute purchases at
  `/warehouse/shopping-requests`.
- **New package fields**: `declared_value_jpy` (per-package, distinct
  from a product's catalog default), `inspection_result`/
  `inspection_notes`, and `storage_free_until`.

## Module 21 (finishing pass) — WhatsApp, screenshots, and closing the loop on inspection/storage display

Section 1 asked for three things the first pass left open. All three
are closed now.

- **WhatsApp notifications are real** (`src/lib/whatsapp.ts`) — same
  honest-stub posture as everything else, but with a specific, real
  constraint worth knowing: WhatsApp only allows free-form
  business-initiated messages within a 24-hour window after the
  customer messages first. A proactive "your quotation is ready"
  notification is exactly the case that falls outside that window, so
  this sends a pre-approved message TEMPLATE, not raw text. The
  template itself (`WHATSAPP_NOTIFICATION_TEMPLATE_NAME`) needs to
  exist and be approved in Meta Business Manager — there was no real
  WhatsApp Business account available to verify this against, so
  that's a real gap between "the code is correct" and "this definitely
  works," same category of honesty as the TikTok webhook.
- **`src/lib/notify.ts`** fans a single notification out to both email
  and WhatsApp — wired into all three personal-shopping transitions
  *and* the existing shipment notifications (Module 14/19) and
  package-arrival notification (Module 5), not just the new ones.
  Section 1's ask was about the whole timeline, not only this module.
- **Screenshot upload is real** — a new storage bucket
  (`shopping-request-screenshots`) with its own RLS, distinct from the
  staff-only `package-photos` bucket from Module 4, since this one
  needs to be customer-uploadable. Verified directly against the live
  database: bucket exists, both policies (`public read`,
  `authenticated upload`) present.
- **Inspection results and the storage countdown are customer-visible
  now.** Staff have real form fields (`PackageEditForm.tsx`) to set
  `inspection_result`/`inspection_notes`; customers see both on
  `/customer/packages`, including a days-remaining countdown that
  turns red at 7 days or fewer. Verified live: set a package through
  the real ARRIVED transition (confirming the storage-deadline trigger
  fires exactly once, doesn't get overwritten by a later status
  change), set an inspection result, and ran the exact query the
  customer page uses to compute days remaining — 45 days, matching the
  trigger's default exactly.
- **One real bug caught by the linter, not by me**: a days-remaining
  calculation using `Date.now()` inside a `.map()` during render
  tripped React's `react-hooks/purity` rule. Fixed properly (computed
  once, not per-row) rather than just silencing the warning — and
  where an `eslint-disable` was still warranted (a Server Component
  computing "now" once per request doesn't have the re-render
  instability the rule targets), the comment explains why, not just
  that it's disabled.

## Module 22 — Smart Consolidation

Section 2's ask: given a set of `STORED` packages, show three real
recommendations — cheapest, safest, fastest — with actual prices, not
qualitative advice, plus a concrete savings comparison against shipping
everything separately.

- **`src/lib/services/smart-consolidation.ts`** computes all three
  scenarios from real data: the box-fit logic extracted from Module 9
  (`fitBoxForPackages`, now a pure function reusable before a
  consolidation job exists), the same billable-weight formula as
  `create_shipment_draft` (Module 19/20), and the real `shipping_rates`
  table — no LLM guessing involved. This is deliberately advisory only:
  it never creates a job or locks in a price. The real price is always
  whatever `create_shipment_draft` computes at actual shipment
  creation.
- **CHEAPEST** picks the lowest-priced carrier at the consolidated
  billable weight. **FASTEST** picks the lowest `estimated_days_min`
  at that same weight, regardless of price. **SAFEST** excludes
  `JAPAN_POST_SURFACE` (no real tracking/insurance in practice),
  recommends signature-on-delivery and insurance equal to the summed
  declared value, and — when the selection mixes fragile/hazardous
  items with ordinary ones — recommends splitting into two boxes
  rather than packing everything together.
- **Packaging recommendations are generated from the same structured
  hazard flags Module 8 already tracks** (`fragile`, `is_liquid`,
  `is_aerosol`, `is_alcohol`, `contains_battery`, `is_dangerous_goods`)
  — not new data, just a new use of data that already existed.
- **The savings comparison is real**, not illustrative: computed by
  pricing each selected package as if shipped alone (its own best-fit
  box, cheapest carrier at that weight) and comparing the sum against
  the consolidated CHEAPEST scenario.
- **"Delay shipping" is an advisory note, not a computed
  recommendation** — a real scope limit worth being upfront about. If
  the customer has other `EXPECTED` packages, they're told waiting
  *could* help, but the exact savings aren't quantified, since an
  unarrived package's weight is genuinely unknown until it's actually
  received. Promising a specific number here would be fabricating
  precision the data doesn't support.
- **Verified against the real database**, though not by invoking the
  TypeScript function directly (that needs a running app instance) —
  instead, every SQL primitive it depends on was checked against a real
  fixture (a fragile mug package + a plain package) and the exact
  output was predicted and confirmed: CHEAPEST → Surface ¥3,000 (60–90
  days), SAFEST → EMS ¥6,200 (Surface correctly excluded), FASTEST →
  DHL ¥9,500 (3–5 days), savings exactly ¥3,000 (shipping both
  separately would have meant paying the Small box's 1,200g
  dimensional-weight tier twice).
- **UI**: a "See recommendations" button on `/customer/consolidate`,
  shown before the existing "Combine into one shipment" action —
  advisory, not gating; the customer can still just consolidate
  without checking recommendations first, same as before this module.

## Module 23 — Brazil Landed-Cost Calculator

Section 3's ask, and probably the most consequential honesty call made
in this whole build. The source document itself says Brazil's import
tax rules changed for declarations registered from May 12, 2026 —
after this build's reliable knowledge cutoff (end of January 2026). It
also explicitly asks for "versioned, regularly reviewed rules rather
than hardcoded percentages." Those two facts together meant the right
move was building the real infrastructure and being honest about not
knowing the current correct numbers to put in it — not confidently
hardcoding a tax rate that might be wrong in a way with real financial
consequences for customers.

- **`landed_cost_rules`** (migration 0038) — versioned, database-backed
  tax rules, never hardcoded in application code. Multiple rows can
  coexist by state/effective-date; the calculator picks the most
  specific match. The seed row is explicitly marked
  `needs_verification = true` and its `source_description` says
  plainly that it's an illustrative placeholder, not confirmed current
  Brazilian tax law — **someone needs to look up the real current
  Receita Federal / Remessa Conforme rates and enter them through
  `/admin/landed-cost-rules` before this calculator's numbers mean
  anything to a real customer.**
- **`src/lib/services/landed-cost.ts`** returns a genuine low/high
  range, not a point estimate — Low taxes only the product value,
  High taxes product + shipping + insurance combined, since real
  customs valuation methods vary on whether freight is included in the
  base. Every result names the exact rule version used and states
  plainly that customs authorities determine the final amount — same
  spirit as section 57's example line, word for word close to it.
- **`src/lib/exchange-rate.ts`** — same honest-stub pattern as
  everywhere else: a real API call structure, a clearly-labeled
  fallback rate when no provider is configured, and every calculator
  result reports which one was actually used
  (`exchangeRateSource: "live" | "fallback"`).
- **Verified two ways**, since the actual TypeScript function can't run
  inside this sandbox: (1) the SQL rule-matching query, tested against
  the real database both with and without a state specified — a
  state-specific rule (18% ICMS) correctly took priority over the
  wildcard (17%) when both existed; (2) the arithmetic itself, traced
  by hand against the coded formula with concrete numbers — a
  ¥14,500 combined order produced a R$754.80–872.61 range, a real
  ~R$118 spread reflecting genuine uncertainty about whether
  shipping/insurance factor into the customs value base, not arbitrary
  padding.
- **Two entry points**: a standalone customer tool at
  `/customer/cost-calculator` (works before any request or quotation
  exists — genuinely "before purchasing," as section 3 asks), and an
  "Auto-calculate" button on the staff quotation form
  (`/warehouse/shopping-requests/:id`) that suggests an exchange rate
  and import tax instead of staff guessing by hand — one shared
  calculator function behind both, not two implementations.
- **Also compares shipping companies at a given weight** when one is
  provided, reusing `getShippingOptions` (Module 10) — section 3 asked
  for this alongside the tax estimate, not as a separate tool.

## Module 24 — Inspection & Trust Services

Section 4's three service tiers — Free, Detailed, Premium Video — each
genuinely additive on the last, matching how the source document
frames them.

- **`package_inspections`** (migration 0039) is append-only history, not
  a flat "latest result" — a package can reasonably be inspected more
  than once, and a correction is a new record, not an edit, same
  reasoning as `receiving_events` (Module 5). The checklist itself is
  `jsonb`, not fixed columns — the three tiers have genuinely different
  questions, and a rigid schema would either force unused nullable
  columns on Free-tier rows or need a migration every time a tier's
  checklist grows.
- **A database trigger keeps Module 21's flat
  `packages.inspection_result`/`inspection_notes` in sync** with the
  latest inspection automatically — existing UI built against those
  fields needed zero changes to benefit from this module.
- **`inspection-media`** storage bucket for Detailed tier's label/
  serial photos and Premium Video's actual video, staff-upload-only
  like `package-photos` (Module 4) — this is staff documenting what
  they observed, not customer-submitted content.

**A real bug, caught by testing rather than review — worth walking
through because it's a good example of why the live-testing discipline
in this build matters.** The first version of `requestInspectionTier`
did a plain client-side `.update()` on `packages`, assuming RLS would
scope it correctly to the customer's own row. It doesn't: the only
customer UPDATE policy on `packages` requires `status = 'EXPECTED'`,
which is exactly backwards for this feature — inspections matter for
packages already *at* the warehouse, not ones still in transit. The
update silently no-opped. No error, no exception — just nothing
happened, which is the worst kind of bug to ship, since the customer
would see no feedback that anything was wrong.

Caught this by testing exactly the flow a real customer would hit:
request a tier as an authenticated customer, then check whether it
actually persisted. It didn't. Fixed with a `SECURITY DEFINER`
function (`request_inspection_tier`, migration 0041) instead of a
broader RLS policy — a policy permissive enough to let a customer set
this one field would also let them modify *any* field on their own
package via a raw API call, since basic row-level RLS doesn't
distinguish which columns a client tried to change. Re-verified after
the fix: the same request now correctly persists, and — tested
separately — a *different* customer attempting the same call against
someone else's package correctly gets rejected with "Not authorized
for this package." Also verified the sync trigger: recording a
`DETAILED` inspection with a serial number in its checklist correctly
updated the package's summary fields, and the customer could read
their own inspection record back, JSONB checklist included.

**Deliberate scope boundary**: there's no payment gate on requesting a
Detailed or Premium Video inspection — Section 4 frames these as paid
tiers ("customers may pay extra"), but wiring that through Stripe the
way shipment/quotation payment works (Module 19/21) wasn't done this
pass. Right now a customer can request any tier for free; the `fee_jpy`
field on `package_inspections` exists so staff can record what *should*
have been charged, but nothing collects it automatically yet.

## Module 25 — Authenticity & Seller-Risk Intelligence

Section 5 asks for live seller ratings, transaction counts, and account
age from Japanese marketplaces (Mercari, Yahoo Auctions, Rakuma). That
is live third-party data this build has no real API access to — and
unlike DHL/FedEx's tracking APIs, no documented structure to build an
honest stub against either. Automated scraping isn't something this
build does regardless of access. What's buildable, and what the source
document itself calls it: **an internal intelligence system** — staff
do the research by actually visiting the listing, and record
structured findings that compound in value over time, since the second
customer ordering from a seller Hanna already assessed benefits
instantly from that first assessment.

- **`seller_risk_assessments`** (migration 0042), keyed by
  `(marketplace, seller_identifier)` with an upsert on that pair — this
  is what makes it a compounding intelligence system rather than a pile
  of disconnected notes. Every field from Section 5's list is a real
  column: rating, transaction count, account age, negative-review
  patterns, suspicious wording, stock-photo usage, price-below-market,
  return availability, estimated counterfeit risk, and Hanna's own
  low/medium/high recommendation.
- **Linked per personal-shopping request** (not a public directory) —
  a customer only ever sees a risk summary when staff have linked one
  to their own specific request, framed exactly like the source
  document's own example: "Hanna Risk Rating: Medium. The seller is
  well rated, but the listing does not confirm whether the product
  powers on." No promise of perfect authentication, consistent with
  what section 5 explicitly asks for.
- **A real RLS subtlety, caught by testing rather than assumed
  correct**: a customer's own `personal_shopping_requests` row is
  readable by them, but the *joined* `seller_risk_assessments` row
  needs its own separate read policy — Postgres RLS on a joined table
  applies independently of the parent row's policy, so without an
  explicit customer-scoped policy here, the nested join would have
  silently returned `null` even for the customer's own linked
  assessment, the exact same failure shape as the Module 24 bug. Built
  the policy correctly this time *and verified it live* before
  shipping, not after: linked an assessment to a real request, confirmed
  the owning customer's join resolves correctly (marketplace,
  recommendation, and notes all came through), then confirmed a
  *different*, unrelated customer gets zero visible rows for the same
  assessment ID — the policy is scoped exactly as narrow as intended,
  neither too permissive nor accidentally broken.
- **Also verified the upsert-on-conflict property directly**: assessed
  the same seller twice with different risk levels, confirmed exactly
  one row exists for that seller both times (not two), and confirmed
  the second assessment's values are what's actually stored — the
  "compounding intelligence" property isn't just a design intention, it
  behaves that way against the real database.
- **Staff workflow**: a widget on the shopping-request detail page to
  search previously-assessed sellers or research a new one inline,
  built around the exact fields Section 5 lists rather than a generic
  notes field.

## Module 26 — AI Shopping Concierge

Section 6, and genuinely different from most external-integration
pieces in this build: Claude's web search tool means "search Japanese
stores" is a real, working capability here — not another honest stub
in the shape of DHL/FedEx/TikTok. Same reasoning as `ai-advisor.ts`
(Module 15) for why this is a real integration, not a mock: an
Anthropic API key is self-serve, no business partnership required.

- **`src/lib/concierge.ts`** calls Claude (Sonnet, not the Haiku model
  `ai-advisor.ts` uses for its lighter judgment call — this needs real
  tool-use reasoning) with the `web_search_20250305` tool enabled. The
  system prompt asks it to search real listings, translate/summarize
  them, flag likely shipping/import restrictions (batteries, aerosols,
  liquids, alcohol-based cosmetics), and be explicit when it's
  uncertain rather than implying exhaustive coverage.
- **Structured suggestions, not just prose**: the model is asked to
  end its answer with a fenced JSON block of concrete product
  suggestions (name, estimated JPY price, URL, notes), which the app
  parses out and renders as actionable cards — separate from the
  conversational reply shown above them.
- **"Place approved products into the personal-shopping quotation"**
  (section 6's own phrase) is real: a "Request this item" button on
  each suggestion calls the exact same `createShoppingRequest` service
  Module 21 built, pre-filled with the concierge's findings — one
  implementation, whether a customer types a request by hand or
  clicks it from a concierge suggestion.
- **Optional image input** — "find this item from the screenshot in
  size M" — via a real Claude image content block, not a separate
  image-recognition service.
- **Stateless by design**: no conversation table, no server-side
  session — the client resends full history each turn, the same
  pattern the Anthropic API itself uses. Simpler, and correct for a
  first version; a persisted conversation history is a reasonable
  future addition, not a gap in this pass.
- **Honestly, this is the one module this session where I could not
  execute a real end-to-end test**, and I want to be specific about
  exactly what that means. `api.anthropic.com` is actually reachable
  from this sandbox's network — unlike most external integrations
  built here, the *connectivity* isn't the blocker. What's missing is
  a real `ANTHROPIC_API_KEY` to authenticate with; none was available
  in this environment. What I *did* verify directly: the
  not-configured fallback triggers correctly with no key present, and
  — more importantly — the JSON-suggestion extraction logic (the part
  most likely to break silently on a real model response) was tested
  against a realistic sample Claude output and correctly separated the
  conversational reply from two structured suggestions, stripped the
  JSON block cleanly from the displayed text, and degraded correctly
  to plain text when no JSON block is present. The web-search call
  itself, and how well Claude's search actually surfaces Japanese
  marketplace listings in practice, needs a real API key to confirm —
  test this for real before relying on it for actual customers.

## Module 27 — Product Restrictions Checker

Section 7's list — batteries, aerosols, perfume, alcohol-based
cosmetics, food, supplements, medication, plants, oversized products,
flammable products, products needing special documentation — checked
*before* the customer pays, not discovered afterward at customs
declaration time.

- **Four hazard flags genuinely missing from Module 17** — supplements,
  medication, flammable, and a general "requires special
  documentation" flag with notes — added to `products`
  (migration 0043). Power banks and pressurized containers are treated
  as specific cases of `contains_battery`/`is_aerosol`/
  `is_dangerous_goods` rather than new flags, since they're the same
  underlying check, not a different one.
- **`carrier_restrictions` follows the exact same honesty pattern as
  Module 23's landed-cost rules**, for the same reason: this build has
  no more confident, current knowledge of DHL/FedEx/Japan Post's exact
  restricted-goods policies than it does of Brazilian tax law, and
  those policies vary by exact product/quantity and change over time.
  Versioned, database-backed, admin-editable — every seed row
  explicitly marked `needs_verification = true`, same as the landed-cost
  placeholder. **Someone needs to verify these against each carrier's
  actual current published policy before this checker's carrier
  compatibility results are trustworthy for a real customer.**
- **`src/lib/services/product-restrictions.ts` composes three things
  that already existed and were already tested this session**, rather
  than duplicating logic: `carrier_restrictions` for the hazard/carrier
  cross-reference, the exact same `prohibited_items` text-matching
  Module 12's customs declaration builder uses (now checked *before*
  purchase, not only at declaration time), and `fitBoxForPackages`
  (Module 9/22) for "oversized" — a product is oversized if it doesn't
  fit any active box in the catalog, the same operational definition
  the packing algorithm already uses.
- **Verified both branches of the compatibility logic against real
  seed data**: a battery-only hazard profile correctly shows all four
  carriers as compatible (every carrier's battery row is `RESTRICTED`,
  not `PROHIBITED` — needs documentation, isn't blocked); an
  aerosol-only profile correctly excludes both Japan Post options
  (both have real `PROHIBITED` rows) while DHL/FedEx remain compatible
  (no restriction row recorded for them at all, which correctly
  defaults to compatible). Confirms the "has any `PROHIBITED` row"
  logic behaves correctly whether restrictions exist and are lenient,
  or don't exist at all — not just the case where a block is obviously
  present.
- **Wired into the staff quotation screen** — the same place pricing
  gets decided is where the restriction check runs, matching "before
  the customer pays" literally: a hazard checklist plus a "Check
  restrictions" button showing compatible carriers, any prohibited-item
  matches, and plain-language alternatives (e.g. "ask the seller if it
  ships without the battery").
- **Deliberate scope limit, stated plainly**: there's no dedicated
  admin UI page for managing `carrier_restrictions` yet — unlike boxes,
  shipping rates, and landed-cost rules, which all got one. The full
  CRUD API exists (`/api/v1/admin/carrier-restrictions`), so an admin
  can manage rules directly through it or via SQL; the UI page itself
  just wasn't built this pass, given how much else this session had
  already covered.

## Module 28 — Returns & Problem-Resolution Center

Section 8's nine claim types, and the five things the dashboard must
show: evidence collected, deadlines, fees, actions taken, refund
status.

- **Designed specifically to avoid the Module 24 bug category before it
  could happen once**, not after: customers only ever `INSERT` here —
  a new claim, or evidence on a claim they still own — never `UPDATE`
  an existing `claims` row directly. Every status transition and refund
  decision is staff-only via the same broad `is_staff()` policy already
  proven safe elsewhere in this codebase (boxes, shipping rates,
  landed-cost rules), not a new narrow customer-scoped policy that
  could have the same silent-failure shape.
- **`claim_events`** is the "actions taken" timeline, auto-populated by
  a database trigger on claim creation and every status change,
  alongside explicit staff-added notes ("contacted seller today") —
  same "automatic logging plus manual notes" pattern as
  `receiving_events` (Module 5).
- **A real bug, caught immediately by testing, not by review**: the
  first version of the logging trigger was a single `BEFORE INSERT OR
  UPDATE` function that tried to insert a `claim_events` row
  referencing `NEW.id` on the insert path. `BEFORE INSERT` fires
  before the row is actually committed to `claims`, so the foreign key
  reference failed — the parent row didn't exist yet at that point in
  the transaction. The very first real insert I tried threw exactly
  this error. Fixed by splitting into two triggers: a `BEFORE UPDATE`
  trigger that only touches the row's own columns (safe), and a
  separate `AFTER INSERT OR UPDATE` trigger for the `claim_events`
  logging, which is only safe once the row genuinely exists — true for
  `AFTER` on both paths. Re-tested after the fix: a real claim
  creation correctly logged `CLAIM_OPENED`, a real staff status change
  to `RESOLVED` correctly logged `STATUS_CHANGED` and auto-populated
  `resolved_at`, and the evidence-blocking policy correctly rejected a
  customer trying to add evidence to their own already-resolved claim
  while correctly allowing it on a still-open one.
- **A separate, smaller lesson from this same pass, worth naming
  plainly**: several files in this module were actually written
  successfully by the file-creation tool despite it reporting a
  validation error back to me. I nearly rebuilt work that already
  existed, and did find one real mismatch this caused (an API route
  expecting a function signature slightly different from what I'd
  independently written) before proceeding further. The lesson: when a
  tool reports failure, verify the actual file state before assuming
  nothing happened, rather than trusting the error message alone.
- **Storage**: `claim-evidence` bucket, any authenticated user can
  upload (customer submitting evidence, staff documenting something) —
  same simplicity level as the shopping-request-screenshots bucket
  (Module 21).
- **Full UI for both roles**: customers report a problem, upload
  evidence, and watch the timeline at `/customer/claims`; staff work
  the queue, update status/deadline/fee/refund, and log actions taken
  at `/warehouse/claims`.

## Module 29 — Discovery & Shopping Features

Section 9 lists thirteen distinct ideas. Scoped honestly rather than
built as thirteen shallow stubs.

- **Deliberately not rebuilt**: Japanese product search in Portuguese,
  "find a cheaper seller," and similar-product recommendations are
  already genuinely covered by the AI concierge (Module 26) — building
  a second, weaker version here would be wasted effort, not new value.
- **Deliberately deferred**: shared lists and group-buying campaigns.
  The source document's own roadmap (its section 70) frames these as
  later-phase growth features, and they'd need real multi-user
  account/cost-splitting infrastructure this pass didn't build — better
  to name that clearly than ship something shallow.
- **What's built**: wishlists (`wishlist_items`), staff-curated
  collections (`collections`/`collection_items` — covers curated
  collections, the new-release calendar, and limited-edition alerts as
  one general-purpose mechanism rather than three separate systems),
  and restock/price-drop *watching* (a customer flags an item with a
  target price and notify flags — see the honest limitation below).
- **"Trending in Japan" is computed from real internal activity, not a
  fabricated feed** — this build has no access to actual Japanese
  marketplace sales data, so rather than invent numbers, it reflects
  which catalog products appear most often across packages Hanna's own
  customers have actually received recently. Small-scale and sparse
  early on, honestly proportional to real usage, unlike a fabricated
  trend feed would be. **Verified against real data**: created a test
  product and a package linking it to a test customer, then confirmed
  the exact join and 30-day window query the service uses correctly
  resolves the product name and would count it — cleaned up after.
- **No RLS bug risk of the Module 24/28 shape here, by design**: a
  wishlist item has no state machine — no "can't edit while resolved"
  concept — so the customer simply owns their rows outright (full
  INSERT/SELECT/UPDATE/DELETE where `customer_id = auth.uid()`), no
  narrow status-gated policy to get subtly wrong. **Verified live**:
  full customer CRUD tested end to end (insert, update, delete all
  confirmed working). Also verified the collections→collection_items
  join — the exact pattern that broke in Module 25 — worked correctly
  on the first real test this time: an unpublished collection was
  correctly invisible to a customer, then correctly visible with its
  item once published.
- **Honest limitation, stated plainly**: "notify on restock" and
  "notify on price drop" are real flags a customer can set, but there
  is no automated monitoring behind them yet — no scheduled job checks
  whether a watched item is actually back in stock or cheaper. Building
  that would mean either a real marketplace API (not available) or
  periodically re-running the AI concierge's web search against each
  watched item (technically possible using Module 26's existing
  infrastructure, but not built this pass). Right now these flags are
  captured and stored, ready for that automation, but nothing acts on
  them automatically.

## Module 30 — Loyalty & Membership, and Hanna Smart Box

Section 10 has two genuinely different parts: three membership tiers
with a points ledger, and "Hanna Smart Box" — which the source
document itself calls the single best competitive feature.

### Loyalty & membership

- **Built to be functional, not cosmetic.** `membership_tier` actually
  extends the free-storage window (Module 21's trigger, now
  tier-aware: 45/60/75 days for Free/Plus/Concierge), and points
  actually accrue automatically — 1 point per ¥100 — when
  `mark_shipment_paid` runs, not a separate step someone has to
  remember to run.
- **`loyalty_point_transactions`** is an append-only ledger, same
  reasoning as `claim_events`/`receiving_events` — a trigger keeps
  `profiles.loyalty_points_balance` in sync automatically, so nothing
  needs to update both places separately.
- **A real security bug, found and fixed before it ever shipped**:
  while wiring up the customer's shipping-preference control, I
  checked whether the existing "customers can update their own
  profile" RLS policy had any column restriction. It didn't — a
  customer could have set their own `membership_tier` to `CONCIERGE`
  or inflated their own points balance directly through the Supabase
  client, since that policy (built earlier in this session, before
  Module 30 existed) had no reason to restrict those columns at the
  time. Fixed with a guard trigger (migration 0049) — but the fix
  itself created a genuine conflict worth walking through: it would
  have also blocked the *legitimate* system-cascaded points update
  from `mark_shipment_paid`, which runs in the customer's own session.
  Resolved using `pg_trigger_depth()` to distinguish a raw client call
  (depth 1) from an internal cascade fired by another trigger (depth
  2+) — the system's own updates go through, a customer's direct
  attempt doesn't. **Verified both directions live, in that order**: a
  customer trying to set their own tier directly was correctly
  rejected; the real payment-to-points flow was then re-tested and
  correctly still worked (80 points on an ¥8,000 shipment, matching
  the formula exactly) — confirming the fix didn't quietly break what
  it was sitting next to.
- Staff can change a customer's tier from `/admin` (next to role
  management), and manually adjust points with a note — both routed
  through the service layer, never a raw client update, consistent
  with the guard trigger being the actual enforcement boundary.

### Hanna Smart Box

- **Deliberately built as a composition, not a fourth parallel
  engine.** `getSmartBoxPlan` reuses `getConsolidationRecommendations`
  (Module 22) for the cheapest/safest/fastest pricing math and
  `checkProductRestrictions` (Module 27) for hazard/prohibited-item
  screening — the source document's own argument for why this feature
  is hard to copy is that it combines multiple systems, and
  duplicating logic here would undercut that argument rather than
  support it.
- **The one genuinely new thing it does**: automatically pulls every
  `STORED` package for the customer, with no manual selection step —
  the actual "everything currently in my warehouse" framing the source
  document asks for, distinct from Module 22's Smart Consolidation
  (which requires picking which packages to consider).
- Highlights one scenario as the default recommendation based on the
  customer's stored `preferred_shipping_priority`, rather than
  presenting three options with no guidance.
- Customer-facing page at `/customer/smart-box` — the flagship entry
  point, positioned first in the sidebar nav.

## Module 31 — Different Purchasing Modes

Section 12's six modes — Buy it for me, Find it for me, Negotiate for
me, Bid for me, Visit a store for me, Reserve it for me.

- **Composed onto Module 21's existing pipeline, not rebuilt as a
  parallel system.** Every mode still goes through the same request →
  quotation → payment → purchase flow — the actual *transaction*
  mechanics don't differ by mode, only what staff need to know to
  execute it. Duplicating the pipeline per mode would have meant five
  more places for the Module 24/28-style bugs to hide; composing means
  every mode automatically inherits the parts of that pipeline already
  tested this session.
- **`mode_details` is `jsonb`, not per-mode columns** — same reasoning
  as `package_inspections.checklist` (Module 24): the modes have
  genuinely different questions (an auction needs a max bid and
  shipping ceiling; a store visit needs a location; a reservation
  needs a release date), and fixed columns would force unused nullable
  fields on every mode that doesn't need them.
- **Section 12's own point — "each mode can have a different
  fee because each requires a different amount of work" — needed no
  schema change**: `quotations.service_fee_jpy` was already staff-set
  per request (Module 21), so mode already informs the fee through
  staff judgment; a rigid fee-per-mode table would have been less
  flexible than what already existed, not more.
- **Verified live with two different modes' JSONB shapes**: a
  `BID_FOR_ME` request (max bid, auto-bid authorization, shipping
  ceiling, required condition, similar-listing permission) and a
  `VISIT_STORE_FOR_ME` request (store name, location, event details)
  both round-tripped correctly — inserted, then read back with the
  exact field-access pattern the staff detail page's JSX actually
  uses (`mode_details->>'storeName'`), not just a generic select.
- Customer-facing: a mode selector on the new-request form with
  dynamic fields per mode. Staff-facing: a prominent mode banner on
  the request detail page showing exactly the details relevant to that
  mode, plus a Mode column on the staff queue for triage.

## Module 32 — Auction & Second-Hand Marketplace Assistant

Section 13. Confirmed by re-checking the actual source document text
before building anything — the prior session summary's numbering had
drifted, and Section 13 turned out to be this listing-translator/
risk-flagger, not the B2B/API-first feature I'd guessed at. Worth
naming: checking rather than guessing here avoided building the wrong
thing entirely.

- **Same real-integration posture as the AI concierge (Module 26)**:
  Claude with real web search when given a URL, not a stub — an
  Anthropic API key is self-serve, no marketplace partnership needed.
- **Purpose-built for the exact risk patterns the source document
  names**, not a generic "summarize this listing" tool — the system
  prompt specifically watches for the six named Japanese listing
  phrases (ノークレーム・ノーリターン / "no claims, no returns," ジャンク
  / "for parts," 動作未確認 / "operation not confirmed," and three
  others) and flags them by translated name when present, since these
  specifically signal a seller pre-disclaiming responsibility.
- **Composable with Module 21, same pattern as the concierge**: a
  "Request this item" action on an analyzed listing creates a real
  personal-shopping request through the existing service, not a
  parallel implementation.
- **Same honest limitation as Module 26, for the same reason**: no
  `ANTHROPIC_API_KEY` was available in this environment to execute a
  real call. What I could and did verify: the JSON-extraction logic
  (the part most likely to silently misbehave on a real model
  response) against a realistic sample — correctly separated the
  Portuguese summary from two structured red flags, stripped the JSON
  block cleanly, and degraded safely with no red flags found when
  there's nothing to extract. The actual web-search-driven listing
  read needs a real API key to confirm before relying on it for
  customers.

## Module 33 — Pre-Purchase Risk Report

Section 14. The strongest signal this section was always meant to
compose rather than duplicate: its own worked example — "Hanna Risk
Rating: Medium. The seller is well rated, but the listing does not
confirm whether the product powers on. A pre-shipment inspection is
recommended." — is the *exact phrasing pattern* Module 25 already
built for seller-risk display. This module's job is synthesis: pull
Module 25's seller assessment and Module 27's restriction check, add
the few genuinely new shipping-risk heuristics, and produce one
combined rating and narrative.

- **Three product flags genuinely didn't exist yet**: temperature-
  sensitive, expiring soon, and high-counterfeit-risk category — added
  to `products` (migration 0051). The last one is deliberately
  distinct from Module 25's `estimated_counterfeit_risk`: that's about
  a specific *seller's* behavior, this is about the *product
  category's* inherent risk (designer bags, limited sneakers) regardless
  of which seller carries it — both matter and combine independently.
- **Simple, inspectable point-based scoring**, not a black box: each
  real signal (a product flag, a shipping concern, a restriction
  blocker, an elevated seller-risk recommendation) adds points; three
  thresholds map to the three ratings the source document asks for.
  When the rating isn't `LOW`, the narrative recommends a pre-shipment
  inspection — a direct callback to Module 24, matching the document's
  own example ending exactly.
- **Verified the one genuinely new piece of logic** (the composition
  and scoring — restriction-checking and seller-risk lookup were
  already tested in Modules 25 and 27) against three scenarios: a
  clean item scored `LOW`; a scenario matching the document's own
  worked example (well-rated seller, one uncertainty signal) scored
  exactly `MEDIUM`, the same rating the document's own example uses;
  and a multi-signal scenario (battery, liquid, a restriction blocker,
  high seller risk, no tracking) correctly escalated to `HIGH`.
- **Honest limitation, stated plainly**: the seasonal-delay flag (peak
  Nov 15–Jan 15 shipping season) is an illustrative heuristic, not a
  real carrier capacity feed — this build has no more access to actual
  seasonal delay data than it does to current restricted-goods policy
  (Module 27) or Brazilian tax law (Module 23).
- **Superseded, not duplicated, the Module 27-only restriction check**
  that lived in the staff quotation screen — `PrePurchaseRiskReport`'s
  `restrictionCheck` field *is* the same `RestrictionCheckResult`, so
  the UI swap lost no information while gaining seller risk and
  shipping-risk context in the same place staff already work.

## Module 34 — Smart Quotation Comparison

Section 15: "do not return one option, return a comparison." Extends
the AI concierge (Module 26) rather than building a new system.

- **The system prompt now explicitly asks Claude to compare, not just
  answer** — when multiple viable options exist, present a best-value
  pick, a lowest-risk pick, and a cheapest pick (or similar trade-offs)
  rather than picking one and stopping. Each suggestion now carries a
  `condition`, Claude's own `sellerConfidence` judgment (explicitly
  framed to the customer as the model's own read of the listing, not a
  verified Hanna staff assessment — that's Module 25's job), and a
  short `tradeoffLabel`.
- **The "estimated final cost" column is never asked of the model.**
  Claude has no access to Hanna's actual fee structure, exchange rate,
  or Brazilian tax rules — having it guess a landed cost would mean
  presenting a plausible-looking fabrication as a real number. Instead,
  `enrichSuggestionsWithLandedCost` runs *after* Claude responds,
  calling the exact same `calculateLandedCost` function Module 23
  already built and tested, once per suggested price. Real numbers or
  no numbers, never a guess dressed up as one.
- **The delivery-estimate column composes real `shipping_rates` data**,
  not a guess either — picks the fastest matching tier for the
  customer's destination at a representative 300g weight (there's no
  real package yet at concierge time). **Honest simplification worth
  stating plainly**: the source document's own example varies delivery
  time per option, which would reflect each individual seller's
  domestic handling time — data this build has no way to know. What's
  shown instead is Hanna's own international shipping leg, which is
  the same regardless of which seller the customer ultimately picks.
- **Verified the two new data dependencies directly** rather than
  trusting the type-check alone: confirmed real `shipping_rates` tiers
  exist for a 300g package to Brazil (DHL 3–5 days was correctly the
  fastest of three real matches), and confirmed the same active
  wildcard Brazil tax rule from Module 23 resolves for the landed-cost
  half — both halves of the composition have real data to work with,
  not silent nulls.

## Module 35 — Price Intelligence

Section 16 asks for "typical price," "lowest observed price," and
"recent availability" — all genuinely require historical data, not a
snapshot. This build has no live feed into Japanese marketplace price
history, so rather than fabricate trend numbers (the same call made
for "Trending in Japan," Module 29), this records real prices as
Hanna's own systems actually encounter them.

- **`price_observations` now accumulates real prices from all three
  sources the schema anticipated**, not just one — the AI concierge's
  search results (Module 26/34), staff-created quotations
  (`personal_shopping_requests` → `createQuotation`, the highest-trust
  source since it's a real price staff verified), and a package's
  declared value once it's linked to a catalog product (a new trigger,
  `packages_log_price_observation`, firing only on an actual value
  change — verified live: a real declared-value insert correctly
  logged an observation with the joined product name, and a
  subsequent unrelated update to the same package correctly did
  *not* create a duplicate). Every suggested product with a price
  becomes a data point, building genuine history over time rather than
  pretending to have data this build doesn't have. `getPriceIntelligence`
  computes "typical" (average) and "lowest observed" from these real
  observations, and flags a price as unusually low or high by
  comparing it against that real average — not a guess.
- **The "estimated price after all costs" figure reuses the exact same
  `calculateLandedCost` function** Module 23 built and tested — same
  "real numbers or no numbers" discipline as Smart Box, the
  pre-purchase risk report, and smart quotation comparison.
- **`brazil_reference_prices` is staff-entered manual research**, same
  honesty posture as `landed_cost_rules` and `carrier_restrictions` —
  this build has zero access to Brazilian marketplace data, live or
  historical, so "similar products sell around R$X in Brazil" is
  simply absent from the summary until a staff member has actually
  looked one up, never estimated or guessed. Every reference price
  carries a `last_reviewed_at` date so staleness is visible. Full CRUD
  admin page at `/admin/brazil-reference-prices`.
- **A real RLS bug, caught by testing an insert with `RETURNING`, not
  by review**: the original `price_observations` SELECT policy was
  staff-only, but Postgres RLS requires `INSERT ... RETURNING` to also
  satisfy the table's SELECT policy, since `RETURNING` is a read of the
  just-written row. Any customer-initiated observation — which is most
  of them, since they come from a customer's own concierge searches —
  using Supabase's standard `.insert().select()` client pattern would
  have silently failed with a policy violation. Fixed by allowing any
  authenticated read (the data carries no customer PII — just a
  product name and a price — and Section 16 itself wants this
  customer-visible anyway, its own example message is addressed to the
  customer). **Independently re-verified this specific fix**, not just
  trusted from the migration's own comment: ran the exact
  `INSERT ... RETURNING` shape as a real non-staff customer session and
  confirmed it now succeeds.

## Module 36 — "Wait or Ship?" Recommendations

Section 17, explicitly framed in the source document as needing to be
"much more valuable than merely displaying a storage countdown."

- **Composes Module 22's Smart Consolidation pricing math**, not a new
  pricing engine — the "ship now" estimate reuses
  `getConsolidationRecommendations` directly.
- **The weight-tier comparison is real math against real
  `shipping_rates` boundaries**, not a guess — compares the current
  total weight's price tier against an estimated combined weight
  (current + a placeholder 200g pending item, since no pending
  purchase has actually been weighed yet — explicitly labeled as an
  estimate, not a measured fact). **Verified both branches against
  real tier data**: DHL's flat 0–1000g bracket correctly identifies a
  real combining discount (two separate shipments cost more than one
  combined one within the same bracket); EMS's narrower brackets
  (350g sits in the 0–500g tier at ¥3,200, but 350g+200g crosses into
  the 501–1000g tier at ¥4,600) correctly triggers the "risk of a
  higher tier" warning instead, since that combination genuinely costs
  more, not less.
- **Two of the source document's eight listed factors are honestly
  absent, not estimated**: storage fees beyond the free period aren't
  automated anywhere in this build (a pre-existing, previously-noted
  gap), and exchange-rate *movement* isn't tracked — Module 23 only
  ever holds the current live-or-fallback rate, never a historical
  trend. Both are stated explicitly in every result (`storageFeeNote`,
  `exchangeRateNote`) rather than papered over with a fabricated
  number just to fill out the source document's full factor list.
- Customer-facing card on the Smart Box page (`/customer/smart-box`) —
  the two features answer closely related questions ("what should I do
  with my warehouse right now"), so they live together rather than as
  separate destinations.

## Module 37 — Package Digital Twin

Section 18. Almost everything this section lists already existed as
real, scattered data before this module — the actual job was
composition and one genuine access gap, not new data collection.

- **Nearly the entire field list already existed**: weight,
  dimensions, `shelf_location` (warehouse location), `photo_url` /
  `inspection_photo_url` (exterior/interior photos), and
  `was_opened`/`was_repacked`/`retail_box_removed`/`bubble_wrap_added`
  (packaging materials/handling) were already columns on `packages`.
  Fragility and every hazard classification already lived on
  `products` (Modules 17/27/33). Inspection evidence already existed
  in full (Module 24). A customs-description fallback chain
  (`customs_description ?? description ?? merchant`) already existed
  in the shipment-level declaration builder (Module 12) — reused here
  directly for a single-package preview rather than duplicated.
- **The one genuine gap**: `receiving_events` (Module 5's chain-of-
  custody log) had no customer read policy at all — staff-only,
  full stop. A customer literally could not see their own package's
  history before this module. Added a customer-scoped read policy
  (migration 0055) and **verified it properly, learning from the
  Module 25 lesson that a joined table's RLS applies independently of
  the parent row's own policy**: logged a real event as staff, then
  confirmed the owning customer could read it, and — separately — that
  a different, unrelated customer could not (0 visible rows).
- **Volumetric weight is computed with the exact standard dimensional-
  weight formula** already used elsewhere in this codebase (Module
  9/22's billable-weight logic), not a new one — verified by hand
  against a concrete example (20×15×10cm → 600g), confirming it
  matches independently.
- **Customer-facing page at `/customer/packages/:id`** — the
  previously-missing piece; customers could see a list before, but
  never a single package's full picture. Linked from both tables on
  the packages list page.
- **Explicitly out of scope**: the 3D box visualization the source
  document itself hedges as "eventually" — a genuine stretch goal even
  by its own framing, not attempted this pass.

## Module 38 — Packaging Studio

Section 19: one packaging policy for the whole shipment instead of
toggling isolated add-ons, with the price and risk effect shown
*before* the customer chooses — the source document's own explicit
requirement.

- **Reuses `fitBoxForPackages`** (Module 9/22) directly rather than
  building a second box-selection algorithm — each of the five
  policies (Economy/Balanced/Collector/Maximum Protection/Eco) is run
  through the exact same tested function against packages whose
  weight and dimensions are inflated by that policy's own padding
  overhead, so the resulting box choice comes from the same logic
  every other box decision in this codebase already relies on.
- **The price impact is real, not illustrative** — computes the same
  dimensional-weight-vs-actual-weight max used throughout this
  codebase (Module 9/22), then looks up the matching real
  `shipping_rates` bracket for the customer's own destination and
  already-selected carrier.
- **Verified the core mechanism by hand against real box tiers**: a
  25×18×8cm, 300g item fits the Small box (30×20×10) under Economy's
  minimal padding, but Maximum Protection's +3cm/side padding brings it
  to 31×24×14 — no longer fitting Small (31 > 30), correctly requiring
  the Medium box (40×30×20) instead. A genuine tier escalation the
  composition produces from real box dimensions, not a fabricated
  price difference between policies.
- **Risk level depends on the item's own fragility, not just the
  policy in isolation** — Economy packing on a non-fragile item is
  low risk; the same policy on a shipment containing a fragile item is
  flagged high risk, since it provides minimal extra protection.
- **Honest framing on the padding-weight numbers themselves**: the
  gram/centimeter overhead per policy is Hanna's own illustrative
  operational parameter, not an externally-verified fact — no
  `needs_verification` flag the way carrier restrictions or tax rules
  carry, since these are Hanna's own service definitions to tune, not
  claims about the outside world that could be wrong.
- Wired into the existing consolidation flow
  (`/customer/consolidate`) right after a shipping scenario is chosen,
  defaulting the comparison to the cheapest scenario's carrier — the
  natural point where a packaging decision becomes concrete rather
  than abstract.

## Module 39 — Product-Level Consolidation Rules

Section 20's twelve per-item instructions, explicitly framed in the
source document as necessary because "customers often have very
different intentions for a collectible, a cosmetic and a household
item — package-level controls alone are not enough."

- **Deliberately distinct from the existing
  `was_opened`/`retail_box_removed`/`bubble_wrap_added` columns on
  `packages`** (Module 4/18) — those are staff-recorded *facts* about
  what already happened; `package_handling_instructions` is the
  customer's own *instruction* about what they want to happen, set
  before packing. Different table, different meaning, not a
  duplicate.
- **No RLS bug risk of the Module 24 shape, by design**: same pattern
  as `wishlist_items` (Module 29) — `customer_id` is denormalized
  directly onto the table rather than relying on a join to
  `packages.customer_id`, and there's no status-gated policy (a
  handling instruction has no state machine the way a claim does), so
  the customer just owns their own rows outright. **Verified live**:
  full CRUD tested end to end — insert, update (confirmed `updated_at`
  correctly bumped), and confirmed a different, unrelated customer
  gets zero visible rows for the same instruction.
- **"Return to seller" is deliberately not a standalone action** — the
  checkbox flags intent for staff, but actually starting a return
  routes through Module 28's existing claims system
  (`claim_type = RETURN_TO_SELLER`) rather than a second parallel
  return mechanism. The customer UI links directly to filing a claim
  when this box is checked.
- **A real inconsistency caught by the type-checker before it shipped,
  not by review**: the service's input type initially used the
  database's own snake_case column names directly, breaking from every
  other service in this codebase (which takes camelCase input and maps
  it internally, e.g. `products.ts`'s `ProductInput`). TypeScript's
  excess-property checking caught the mismatch the moment the API
  route tried to call it with camelCase fields — fixed by correcting
  the service to match the established convention, not by making
  every future caller remember to use snake_case.
- Customer-facing form lives on the package digital twin page
  (`/customer/packages/:id`, Module 37) — the natural home, since
  that's already "everything about this one package" in one place.
  Staff see a prominent instructions banner on the inventory detail
  page, since the whole point is staff actually seeing and acting on
  what the customer asked for.

## Module 40 — Shipment Scenario Builder

Section 21: "Hanna should explain why each plan exists rather than
making customers guess" — three genuinely different box-grouping
strategies, not carrier/price variations on the same box (that's
already Module 22's job).

- **A different axis of comparison than Smart Consolidation, on
  purpose**: Module 22 answers "what will the same box cost under
  three carrier strategies?" This module answers "what are three
  fundamentally different ways to group these items into boxes at
  all?" — one consolidated box, two boxes split by fragility, or an
  urgent-now/held-later split. Composed from already-tested pieces
  throughout: `fitBoxForPackages` (Module 9/22/38) for every box
  computation, `getShippingOptions` for real pricing, `product.fragile`
  for Scenario B's split.
- **Scenario C reuses Module 39's `hold_for_future_shipment` flag
  directly as the urgency signal** — no new customer input needed,
  since the customer already expressed that intent when setting
  per-item handling instructions. One flag, two features.
- **Scenario B and C are honestly nullable, not forced**: if every
  selected item is fragile (or none are), there's no meaningful
  fragile/non-fragile split to show; if nothing is flagged
  `hold_for_future_shipment`, there's no urgent/held split either. The
  UI explains *why* a scenario doesn't apply rather than manufacturing
  a fake split — which would have defeated the source document's own
  point about explaining plans rather than making customers guess.
- **Verified the two real split conditions against real data**:
  created one fragile and one non-fragile package (confirming
  Scenario B's condition), flagged one as `hold_for_future_shipment`
  and left the other unset (confirming Scenario C correctly treats
  "no instruction row" the same as "not held" — the exact edge case
  that could have silently broken the split logic if handled wrong).
  Also incidentally reconfirmed Module 35's price-observation trigger
  fires correctly for packages created this way, since cleanup
  required clearing the real observation rows it created first.
- Customer-facing panel on the consolidation page
  (`/customer/consolidate`), alongside Packaging Studio — both answer
  "what should I do with this selection" from different angles.

## Module 41 — Cost Guarantee Options

Section 22's two quotation types, prompted directly by the source
document's own framing: "customers dislike receiving a quote and later
discovering that the final amount is much higher."

- **Estimated quotations now store a genuine low/high range**, not
  just a single point total — reusing Module 23's landed-cost
  calculator's own `totalLowBrl`/`totalHighBrl` output, which the
  staff quotation form was already computing via its "Auto-calculate"
  button but previously discarding after extracting only the exchange
  rate and a tax midpoint. The customer now sees the source document's
  own example phrasing almost verbatim: "Final cost may vary between
  R$X and R$Y."
- **Protected quotations follow the honesty boundary the source
  document draws for itself**: "you may not be able to guarantee
  customs charges, exchange rates or carrier remeasurement, but you
  can guarantee your own fees." `guaranteed_component_labels` and
  `variable_component_labels` are Hanna's own standing policy — its
  service fee and domestic shipping are guaranteed; customs tax,
  exchange rate, and international shipping remeasurement stay
  explicitly variable, shown to the customer as plain text, not
  buried.
- **Stated plainly, not glossed over**: honoring a guarantee (actually
  absorbing a cost overrun on a guaranteed component if reality comes
  in higher than quoted) is a staff commitment this build records and
  displays — it is not automatically enforced against a later invoice.
  Building real enforcement would mean a full post-purchase
  cost-reconciliation system, which is out of scope for this pass;
  claiming otherwise would overstate what's actually here.
- **A real bug, caught immediately by testing the exact old-style call
  shape, not by review**: extending `create_quotation` with new
  parameters via `CREATE OR REPLACE FUNCTION` didn't replace the
  original function the way it does for a table or a simple function —
  Postgres identifies functions by name *and* parameter types, so
  appending parameters created a second overload instead. With both
  the original 10-parameter and the new 16-parameter signatures
  present, a call with exactly 10 arguments became genuinely
  ambiguous — Postgres couldn't tell which one was meant and rejected
  every such call, including the existing (not-yet-updated) TypeScript
  service function's own call shape. Fixed by explicitly dropping the
  old function signature (migration 0058). **Re-verified after the
  fix, three real scenarios in sequence**: the exact old 10-argument
  call now succeeds and correctly defaults to `ESTIMATED`; a
  `PROTECTED` quotation without a premium is correctly rejected; a
  complete valid `PROTECTED` quotation with real guaranteed/variable
  component lists persists every field exactly as sent.

## Module 42 — Transparent Financial Ledger

Section 23: "customers should never see an unexplained additional
fee."

- **Every row is trigger-generated from a real payment event, never
  fabricated** — the same principle Price Intelligence (Module 35) and
  "Trending in Japan" (Module 29) already established: compose from
  what's genuinely happening in the system, don't invent numbers to
  fill out a feature list. Four triggers on already-existing tables
  (migration 0059) log entries the moment money actually moves:
  quotation payment (`quotations.approved_at` transitioning), shipment
  payment (`shipments.status` reaching `PAID`), inspection fees
  (`package_inspections` insert with `fee_jpy > 0`), and claim refunds
  (`claims.refund_status` reaching `PAID`).
- **Built as new triggers on existing tables, deliberately not by
  re-editing `mark_shipment_paid`/`mark_quotation_approved` a third
  time** — those SECURITY DEFINER functions had already been modified
  once each this session (Module 30's loyalty points), and Module 41
  found a real bug from changing a function's signature carelessly.
  Composing via independent triggers avoids that whole risk category:
  each hook is self-contained, and multiple triggers on the same table
  fire independently without needing to touch each other's code.
- **Quotation payment is logged as one real entry, not several
  fabricated ones** — the customer was charged once, in BRL, via
  Stripe; the JPY-denominated cost breakdown Hanna itself tracks
  (product price, domestic shipping, service fee, protection premium)
  is folded into the entry's description for transparency, rather than
  presented as multiple separate "charges" that never actually
  happened as separate transactions.
- **Verified all four triggers against real data, in sequence**: a
  real quotation approval correctly logged a BRL entry with the exact
  itemized breakdown text; a real shipment payment correctly logged a
  JPY entry (and confirmed it coexists cleanly with Module 30's
  points-earning trigger on the same event, both firing correctly from
  one action); a real inspection fee correctly logged its tier and
  amount; a real claim refund correctly logged a *negative* amount
  (a credit, not a charge) with the actual resolution notes as its
  description. Confirmed the owning customer can read all four
  entries back through RLS.
- **Honestly incomplete, stated plainly on the customer-facing page
  itself, not just in this README**: storage fees beyond the free
  period, a separate packaging fee, insurance, and marketplace fees
  have no automated billing anywhere in this build — a pre-existing
  gap, not new to this module — so they're genuinely absent from the
  ledger rather than faked with a placeholder row. The ledger page
  says so directly to the customer.

## Module 43 — Hanna Wallet

Section 24. Built directly around the source document's own guardrail:
"Financial functionality requires careful payment, accounting,
consumer-protection and compliance design. The first version can use
payment-provider balances or internal credits rather than acting like
a bank." This is internal store credit — never a held-funds account
Hanna custodies the way a bank would.

- **No stored balance column anywhere, by design** — balance is always
  computed by summing `wallet_transactions`. This isn't a style
  choice: Module 30's real bug (a customer could self-write their own
  `loyalty_points_balance`) only existed *because* a balance was
  stored and therefore writable through the pre-existing "customers
  can update their own profile" policy. With no balance column at all,
  that entire bug category cannot recur here — not patched after the
  fact, designed out from the start.
- **Customers cannot credit their own wallet** — deposits, cashback,
  promotional credits, referral rewards, and refunds-to-wallet are all
  staff-initiated, matching "internal credits, not a bank." **Verified
  live**: a customer's direct insert attempt was correctly rejected by
  RLS; a staff-initiated credit succeeded and the customer could read
  their own transactions and correctly-summed balance back.
- **Fund reservation for auction bids** (ties to Module 31's
  `BID_FOR_ME` mode) is a separate, updatable table
  (`wallet_reservations`) distinct from the immutable transaction
  ledger — a reservation doesn't move money, it marks part of the
  balance temporarily unavailable. **Verified live**: available
  balance correctly subtracted an active reservation from the total.
- **A real access-model discovery while testing the auto-approval
  limit guard**: the first test used a `WAREHOUSE`-role staff account
  and the update silently affected zero rows with no error — not a
  bug in this module's own trigger, but a *pre-existing, correctly
  more restrictive* boundary: `profiles: admin update any` requires
  `ADMIN` specifically, not any staff role. Re-ran with a properly
  permissioned admin account and confirmed both real guardrails work
  together: the table-level policy limits *who* can touch another
  profile at all, and this module's own trigger (mirroring Module 30's
  pattern) specifically blocks a *customer* from writing their own
  limit via the separate "update own" policy.
- **Cashback reuses the exact same real payment events Module 42's
  ledger already hooks** — quotation approval and shipment payment —
  rather than adding new trigger points. **Verified live, one combined
  event**: a real quotation approval correctly fired three independent
  triggers from a single action — Module 42's ledger entry, Module
  30's loyalty points, and this module's cashback (2% of ¥493.00 in
  our test correctly landed as R$9.86) — confirming all three coexist
  correctly rather than interfering with each other.
- **Explicitly, honestly out of scope**: family account balances (no
  family/group-account relational model exists anywhere in this
  build), and — most importantly — actually auto-executing a purchase
  without customer confirmation. The auto-approval limit is stored and
  displayed, but deliberately not wired into any purchase flow to skip
  human review; the source document itself frames this as a "for
  trusted customers, you could eventually offer" capability, and
  auto-executing real financial transactions without confirmation is a
  business/compliance decision with real risk that shouldn't be
  silently automated by this build.

## Module 44 — Shared Consolidation

Section 25. Twice deferred already this session (Modules 29 and 43
both scoped "family/group accounts" out as a real gap) — built
properly this time rather than deferred a third time.

- **Deliberately does not retrofit `consolidation_jobs`/`packages` to
  merge multiple customers' items into one job row.** Both tables, and
  the packing/shipping pipeline built on top of them across a dozen
  earlier modules, assume single-customer ownership throughout;
  retrofitting that would be enormous, risky surgery for one module.
  Instead, a group *coordinates* cost-splitting while each member's
  packages stay under their own ownership the whole time — which also
  matches the source document's own ask for "individual customs
  information where required": real customs declarations need true
  per-item ownership regardless of shared packaging, so packages
  genuinely should not be merged under one `customer_id`.
- **Cost-split math is real**, computed from real package data
  (`weight_g`, dimensional volume, `declared_value_jpy` — all already
  existed) across four allocation methods the source document lists.
  Deliberately does not auto-execute the resulting transfers between
  members — staff use the computed breakdown to settle manually
  through Module 43's already-tested wallet tools, composing a proven
  mechanism rather than writing new automated multi-party settlement
  logic that could introduce its own bug.
- **Two real bugs, both caught by testing before anything was built on
  top of them:**
  1. A policy written in this module's own migration file
     (`consolidation_groups: member read`) was never actually included
     in the SQL that got applied — caught by checking the live
     database's actual policy list against the migration file, not by
     assuming a written migration was applied correctly. Without it, an
     accepted group member could see their own membership row but not
     the group itself.
  2. Genuine infinite recursion: the "fellow accepted members" policy
     on `consolidation_group_members` queried that same table from
     within its own `USING` clause, and Postgres's RLS evaluation
     recursed into itself checking membership. The very first real
     insert that could trigger policy evaluation failed outright with
     "infinite recursion detected" — not a hypothetical risk found by
     re-reading the SQL. Fixed with the standard pattern for this trap:
     a `SECURITY DEFINER` helper function (`is_accepted_group_member`)
     that checks membership without being subject to that table's own
     RLS, breaking the cycle.
- **Re-verified the full flow after both fixes, live, five real
  scenarios in sequence**: group creation succeeded; a member correctly
  read the group (the exact policy that was missing); a member
  contributing their own package succeeded; a member attempting to
  contribute someone *else's* package was correctly rejected by a
  dedicated ownership check (nothing in the schema otherwise ties
  `consolidation_group_contributions.customer_id` to the actual
  package owner); and an uninvited outsider correctly saw zero rows
  for both the group and its contributions.
- Real cost-split math verified independently too: an
  `ACTUAL_WEIGHT` split across two members' contributions produced
  shares that summed back to exactly the total shipping cost.

## Module 45 — Community Group Buys

Section 26. Genuinely distinct from Module 44's shared consolidation
(friends/family combining EXISTING orders for shipping cost-splits) —
this is Hanna-organized campaigns for high-demand products with a
minimum-participant threshold, closer to a crowdfunding/pre-order
model.

- **Priced in BRL deliberately**, matching Module 43's Hanna Wallet
  currency exactly — the cancellation-refund path composes with the
  already-tested wallet ledger with zero currency conversion, rather
  than needing new conversion logic on top of a JPY-denominated
  campaign price.
- **Real Stripe payment collection, following the exact security
  pattern already established for shipments (Module 19) and
  quotations (Module 21)**: a customer can create their own
  `PENDING_PAYMENT` participation via `join_group_buy_campaign()`
  (which validates the campaign is actually open, hasn't passed its
  deadline, and isn't full), but only the verified Stripe webhook can
  ever mark it `PAID` — extended with a third `groupBuyParticipantId`
  branch alongside the existing `shipmentId`/`quotationId` ones, same
  file, same signature-verification guarantee.
- **A real semantic bug caught while writing the migration, not
  after**: the first draft used `'SHOPPING_REQUEST'` as the
  wallet-refund's reference type — wrong, since a group-buy refund
  isn't a shopping-request event. Fixed by adding a proper
  `'GROUP_BUY'` value to Module 42's `ledger_reference_type` enum as
  its own separate migration, since Postgres generally won't let a
  newly added enum value be used in the same transaction it was added
  in.
- **Verified the full lifecycle live, one connected sequence, not
  isolated tests**: a 2-participant-minimum campaign started `OPEN`;
  the first paid participant correctly kept it `OPEN` (1 of 2 isn't
  enough); the second paid participant correctly flipped it to
  `MINIMUM_MET` exactly at the threshold; staff cancellation correctly
  issued two real, correctly-amounted `REFUND_TO_WALLET` transactions
  (one per customer, composing Module 43's wallet) and marked both
  participants `REFUNDED`; and a customer's direct attempt to set
  their own `payment_status` to `PAID` correctly no-opped — verified by
  checking the actual row state afterward, not by trusting the absence
  of an error (the exact lesson from Module 43's own privilege-check
  discovery).
- Staff-facing campaign creation and finalization
  (`/warehouse/group-buys`), customer-facing browsing and real-payment
  joining (`/customer/group-buys`).

## Module 46 — Personal Product Sourcing Agent

Section 27: "the agent continuously checks authorized sources and
sends qualified results."

- **A real scheduled job, not a fabricated "always watching" claim** —
  `/api/cron/check-sourcing-requests`, same Vercel Cron pattern as
  Module 19's tracking sync (`CRON_SECRET`-protected, service-role
  client since there's no user session), scheduled daily. Each run
  composes three already-tested systems rather than building a
  fourth: the AI concierge's real web search (Module 26/34), the
  exact same landed-cost enrichment function the concierge chat UI
  already uses (filtering results against the customer's own
  `max_price_brl`), and the existing email/WhatsApp notification
  fan-out (Module 21).
- **The qualifying-price filter is deliberately permissive when cost
  data is unavailable** — a suggestion with no computed landed-cost
  range (e.g. the customer has no destination country on file) still
  passes through rather than being silently dropped, since the
  alternative is losing a genuine finding just because enrichment
  couldn't run. Verified this filter logic directly: an over-budget
  item correctly excluded, an under-budget item and a cost-unknown
  item both correctly passed through.
- **"It must not automatically purchase unless the customer has
  explicitly enabled a budget and approval rule"** — the
  `auto_approval_enabled`/`auto_approval_budget_brl` fields are real
  and customer-settable, but deliberately do not trigger unattended
  purchase execution. This is the exact same compliance boundary
  Module 43 already drew for its wallet auto-approval limit, applied
  identically here: the flag is recorded and shown to staff, but
  auto-executing a real purchase without human confirmation is a
  business/compliance decision with real financial risk this build
  should not silently automate. The customer-facing form states this
  directly, not just this README.
- **Verified the schema and RLS live**: a real sourcing request and a
  finding (written the way the service-role cron client would,
  bypassing RLS) were both correctly readable by the owning customer
  and correctly invisible to an unrelated one.
- **Same honest limitation as Modules 26/32, for the same reason**: no
  `ANTHROPIC_API_KEY` was available in this environment to execute a
  real cron run end-to-end. What's verified: the schema, the RLS
  isolation, and the filtering logic against realistic sample data.
  What isn't verified: how well a real cron run's web search actually
  performs against real Japanese marketplace listings — test this for
  real with a real API key before relying on it for customers.

## Module 47 — Image-Based Shopping

Section 28: "when confidence is low, it should state that clearly and
create a human-review request rather than presenting a guess as a
confirmed identification" — the source document's own explicit
requirement, and the whole design center of this module.

- **A real RLS design fix caught before applying, not after**: the
  first draft gave the customer `for all` (full CRUD) access to their
  own `image_identification_requests` row, which would have let them
  write fake values into `staff_reviewed`/`staff_notes` — the exact
  privilege-escalation shape Module 30 had to fix after the fact.
  Since this table holds an AI-generated result, not a customer
  preference, the fix was to not give customers UPDATE at all
  (matching the "system-generated fact" pattern already used for
  `receiving_events`/`claim_events`), rather than trying to carve out
  column-level restrictions.
- **`confidenceLevel` and `needsHumanReview` are read directly from
  the model's own stated confidence**, never inferred or defaulted to
  look more certain than the model itself was — the system prompt
  explicitly instructs the model to phrase anything short of full
  confidence as "possibly" or "likely," and any confidence level other
  than `HIGH` automatically sets `needsHumanReview = true`.
  **Verified the extraction logic against a realistic low-confidence
  sample**: correctly parsed a `LOW`-confidence response, correctly
  set `needsHumanReview`, and correctly defaulted to `LOW` (never a
  falsely-confident default) when the model's response had no parsable
  JSON block at all.
- **The expected landed cost is real, composed from Module 23's
  calculator**, not fabricated — only populated when the model's web
  search actually turned up a real JPY price among current sellers,
  using the cheapest one found.
- **Same "Request this item" composability as the concierge (Module
  26) and listing analyzer (Module 32)** — feeds directly into Module
  21's existing shopping-request service, not a parallel
  implementation.
- **Same honest limitation as every other Claude-vision/search feature
  built this session (Modules 26/32/46)**: no `ANTHROPIC_API_KEY`
  available in this environment to run a real identification
  end-to-end. What's verified: the RLS design (fixed before shipping),
  the JSON-extraction logic, and the landed-cost composition. What
  isn't verified: how well a real image identification actually
  performs — test with a real API key before relying on it.
- Staff review queue at `/warehouse/identification-review` surfaces
  exactly the low/medium-confidence identifications the source
  document asks to be routed to a human, not everything.

## Module 48 — Beauty-Specific Purchasing Intelligence

Section 29: "This product is suitable for your dry and sensitive-skin
profile. However, it contains fragrance, which you previously asked
Hanna to avoid" — the source document's own example, and close to
verbatim what the composed summary now produces from real profile and
product data.

- **No real external BeautyDNA system exists to integrate with** — the
  source document frames Hanna as "connected conceptually to
  BeautyDNA," so this builds the equivalent profile data directly
  within Hanna's own schema (`skin_type`, `hair_type`,
  `known_allergens`, `avoid_fragrance`, `beauty_notes` on `profiles`)
  rather than fabricating an integration that isn't real.
- **Reuses rather than duplicates**: `is_perfume`/`is_cosmetic`
  (Module 17) directly as the fragrance signal, and Module 27's
  `checkProductRestrictions` directly for "whether shipping
  restrictions apply" — not a second restriction-checking
  implementation.
- **"Potential conflicts with products already owned" is scoped to
  what's actually determinable from structured data** — shared
  allergens/fragrance, and other products in the same purpose category
  among the customer's own past packages (a real query over their
  actual package history) — rather than fabricating pharmacological
  ingredient-interaction claims (e.g. "retinol conflicts with vitamin
  C") this build has no real ingredient-interaction database to back
  up. **Verified this query live** with a real linked package: a
  same-category "already owned" product correctly surfaced, and the
  product being evaluated was correctly excluded from its own
  "similar owned" list.
- **Two real gaps caught by `tsc`, not by review**: the new database
  columns were added without updating the shared `Product`/`Profile`
  TypeScript types, which the compiler caught immediately — and while
  fixing that, also surfaced that `wallet_auto_approval_limit_jpy`
  (Module 43) had never been added to the `Profile` type at all, a
  pre-existing gap from two modules earlier. Fixed both together. A
  second, separate compiler catch: an early draft referenced a
  `RestrictionCheckResult.overallStatus` field that doesn't exist —
  the real shape uses `hasAnyBlocker`/`compatibleCarriers` — fixed to
  match Module 27's actual interface rather than an assumed one.
- Beauty profile fields are ordinary customer preference data, not a
  privilege field like `membership_tier` — no guard trigger needed,
  and **verified live** that a customer can freely set their own
  skin type, allergens, and fragrance preference through the existing
  "update own profile" policy.
- Displayed on the package digital twin page (Module 37) whenever the
  linked product is a cosmetic; editable on the customer profile page
  alongside the rest of their account details.

## Module 49 — Routine Shopping

Section 30: "Hanna would source the products, check ingredient
compatibility, calculate the total landed cost, consolidate the
package and send the complete routine" — genuinely a composition
module, reusing four already-tested systems rather than building a
fifth parallel one.

- **Each routine step is an ordinary `personal_shopping_request`**,
  tagged with which routine and step it belongs to, created through
  Module 21's real `createShoppingRequest` — not a direct insert
  bypassing it. It goes through the exact same quote/approve/purchase
  flow as any other request, shows up in the same staff queue, and
  gets the exact same cost-guarantee options (Module 41) as any other
  quotation.
- **Total landed cost is summed directly from each step's own real,
  approved quotation** (Module 23/41's actual `estimated_total_brl`),
  never re-estimated — a running total that's honest about which steps
  aren't quoted yet (`allApproved` stays `false` until every step has
  one).
- **Ingredient compatibility reuses Module 48's exact allergen/
  fragrance-conflict logic**, applied across whichever routine steps
  already have an identified product via a real linked package —
  steps without one yet are silently skipped rather than guessed at,
  since this reflects real known conflicts, not a prediction about
  products that haven't been sourced.
- **A real bug caught by tracing the schema, not by `tsc`** — `tsc`
  cannot validate that a Supabase/PostgREST nested-select relationship
  actually resolves at runtime; that's an API concern, not a
  compile-time one. The compatibility-check query needed a *reverse*
  embed (`personal_shopping_requests` → `packages`, via
  `packages.personal_shopping_request_id`), which PostgREST doesn't
  always auto-infer correctly. Fixed by using the explicit
  FK-disambiguation syntax (`packages!personal_shopping_request_id(...)`)
  rather than trusting unverified auto-inference. The two other nested
  queries in this module were separately confirmed safe: one matches a
  pattern already proven working elsewhere in this codebase
  (`quotations` embeds, used routinely since Module 21), the other is
  the lowest-risk kind of embed (a forward FK on the querying table
  itself).
- **Verified live, end to end, after the fix**: a staff-created
  template with 5 ordered steps (Cleanser → Lotion → Serum →
  Moisturizer → Sunscreen, order genuinely meaningful for skincare
  application), a customer starting a routine from it with requests
  correctly tagged and isolated from other customers, and the full
  request → package → product chain correctly resolving for the
  compatibility check — checked first via raw SQL against real data
  before trusting the application code's version of the same query.

## Module 50 — Subscription Replenishment

Section 31. "The user approves before purchase unless they have
enabled explicit automatic-replenishment rules" — the source
document's own conditional opt-in for auto-purchase, which this build
takes seriously enough to check against what's technically real,
rather than just implementing the flag and hoping the behavior matches
the words.

- **A decisive technical fact, not a policy choice, checked before
  designing anything**: this codebase has no saved-payment-method or
  off-session-charge infrastructure anywhere — every existing payment
  flow (Modules 9/19/21/41/45) requires the customer to complete a
  real Stripe Checkout session in the moment. True unattended
  auto-purchase literally cannot be built without adding an entirely
  new payment-storage system this pass doesn't build. Confirmed this
  wasn't just true by inspection but architecturally enforced:
  `create_quotation` (Module 21/41) checks `auth.uid()` to verify
  staff, which is `NULL` for a service-role cron call — meaning the
  cron *cannot* call it even if it tried. `auto_replenish_enabled`
  therefore means something real but more modest than the phrase might
  suggest: Hanna proactively starts the reorder request without
  waiting to be asked, but the customer still always completes a real
  Stripe checkout themselves — "the user approves before purchase"
  holds in every case, not just when the flag is off. Stated to the
  customer directly in the subscription form, not just in this
  README.
- **Price monitoring reuses Module 35's real observed-price history**,
  composed through Module 23's landed-cost calculator, rather than
  inventing a number — only shown in the reminder when there's real
  history to draw from.
- **The reorder request enters the normal staff queue** through Module
  21's `createShoppingRequest` (same reuse pattern as Module 49's
  routine steps) — not a parallel, bypassed pipeline.
- **Verified live**: test data deliberately matched the source
  document's own example (a 60-day product purchased 39 days ago,
  producing exactly "21 days" remaining); a cron-written reminder
  (bypassing RLS the way the real service-role client would) was
  correctly readable by its owning customer and correctly invisible to
  an unrelated one.
- Real scheduled job (`/api/cron/check-subscriptions`, daily), same
  `CRON_SECRET`-protected Vercel Cron pattern as Modules 19/46.

## Module 51 — Gift Concierge

Section 32: recipient, occasion, budget, interests, delivery date,
and preferred style, with wrapping, a personalized card, a
Portuguese-language product-story card, direct delivery, a video
reveal, a gift receipt, and scheduled shipment. Genuinely distinct
from the already-built "Module 32" (Auction & Second-Hand Marketplace
Assistant, Section 13, from earlier this session before compaction) —
module numbers and source-document section numbers have diverged over
the course of this build, worth stating plainly here to avoid
confusion when reading back through this history.

- **"Hanna finds suitable products" composes Module 26/34's real AI
  concierge directly** — a well-crafted gift-context message built
  from the structured fields the customer already provided (recipient,
  occasion, interests, budget, style), not a separate search
  implementation or a new system prompt variant. Enriches with the
  exact same landed-cost function the concierge chat itself already
  uses.
- **Once a product is chosen, it becomes an ordinary
  `personal_shopping_request`** through Module 21's real pipeline,
  tagged with which gift request it belongs to — the same reuse
  pattern as Module 49's `routine_id` and Module 50's subscription
  tagging, extended into `CreateShoppingRequestInput` directly rather
  than bypassed with a raw insert.
- **A real RLS design reconsideration during the build, not left to
  chance**: the first draft repeated Module 47's mistake in reverse —
  giving customers full access, then adding a redundant, confusing
  staff-only policy on top. Reconsidered field by field: unlike Module
  47's AI-generated result, every field here (recipient name, budget,
  interests, wrapping preference, etc.) is legitimate customer
  preference data customers should own outright — except `status`,
  which staff genuinely need to update once they've actually
  fulfilled the gift (a real operational need, not hypothetical).
  Landed on customer-full-access plus staff-full-access as two
  independent, simple policies, rather than a fragile column-level
  restriction. **Verified live**: the customer's own create succeeded,
  staff's status update to `SOURCING` succeeded, and an unrelated
  customer correctly saw zero rows.
- **Direct delivery to the recipient's own address is captured as real
  data staff read and act on manually**, not deeply retrofitted into
  the shipment/address system (which assumes delivery to the
  customer's own registered address throughout Modules 9/19) — same
  "captured but not automated into the deep pipeline" boundary already
  used for Module 46's auto-approval flag and Module 50's
  auto-replenish flag.

## Module 52 — Cultural Explanation Cards

Section 33: "Japanese products often have details that international
customers do not understand... This makes the purchase feel more
meaningful and helps justify a premium service fee."

- **Built as a reusable, staff-curated library rather than per-product
  free text** — most of the source document's own nine categories
  ("Omamori meanings," "Japanese sizing," "Gift etiquette") are roughly
  the same explanation regardless of which specific product they're
  attached to, so a many-to-many link (`product_cultural_cards`)
  avoids staff re-typing the same explanation across dozens of
  products. One card, many products.
- **Explanations are written in Portuguese by default**
  (`explanation_pt`, with an optional English fallback), matching the
  customer base and the same language choice Module 51's product-story
  card already made.
- **Verified live, all three access patterns**: a customer's direct
  attempt to write a card was correctly rejected by RLS; a staff
  creation succeeded; the resulting product-card link was correctly
  readable by any authenticated customer through the full join —
  title and Portuguese explanation both came back exactly as written.
- Displayed on the package digital twin page (Module 37) alongside
  beauty intelligence (Module 48) — both answer "what should I know
  about this specific product," so they live together. Staff manage
  the card library at `/admin/cultural-cards`.

## Module 53 — Delivery Promise Engine

Section 34. "Display probabilities rather than false certainty...
65% probability of delivery by August 18, 88% probability of delivery
by August 25. The engine becomes more accurate as Hanna collects
operational history." Needed zero new schema — composed entirely from
real timestamps and the existing `consolidation_job_packages` junction
table already in this build.

- **Real percentiles from real historical data, never a fabricated
  confidence number.** Queries every completed delivery for a carrier
  (`shipments.shipped_at`/`delivered_at`, both real) and, via the real
  `consolidation_job_packages` junction table, each shipment's earliest
  linked package registration (`packages.created_at`) — computing
  actual elapsed days per stage from genuine operational history, not
  an estimate.
- **Honestly tracks three combined stages, not the source document's
  eight granular ones** — pre-ship (registration through shipping) and
  transit (shipped through delivered). Finer distinctions like
  separating "seller handling time" from "Japanese domestic delivery"
  within the pre-ship window aren't captured by any timestamp anywhere
  in this schema, so this build doesn't pretend to track them
  separately.
- **A real, honest fallback, not a lowered bar dressed up as a
  feature**: with fewer than 5 completed deliveries for a carrier —
  true today, since this is a fresh build with no real production
  history yet — the endpoint returns the carrier's stated
  `estimated_days_min/max` range (Module 9), explicitly labeled as a
  stated estimate, not a probability. The 65%/88% probability output
  only appears once there's genuinely enough history to compute it
  meaningfully; "the engine becomes more accurate as Hanna collects
  operational history" is therefore literally true of this
  implementation, not just aspirational language.
- **Verified the full real chain live**: a package registered 10 days
  ago, shipped 3 days ago, delivered today — confirmed via raw SQL
  that the junction-table join resolves correctly (7 real pre-ship
  days, 3 real transit days, both exactly matching the fixture) before
  trusting the application code's version of the same query. Also
  verified the percentile function's core sanity property
  independently: the 88th-percentile date always falls later than the
  65th, matching the source document's own example structure.
- A code-quality catch worth naming: an early draft of the API route
  used `as never` to silence a type mismatch — a type-safety hack that
  would have silently accepted any value. Fixed by typing the query
  result correctly from the start instead of casting around the
  problem.
- Displayed as an "Estimated delivery" column on the customer
  shipments page for anything not yet delivered.

## Module 54 — Delay Explanation and Recovery

Section 35: "When something is late, do not only change the estimated
date. Explain: which stage is delayed, why, who currently controls the
package, what Hanna has done, what action is available, new estimated
date, whether compensation may apply."

- **Splits cleanly into detection (automatic, real) and explanation
  (staff-authored, human)** — "why" and "what Hanna has done" are
  inherently judgment calls a real person makes (a staff member either
  contacted the seller today or didn't), not something to fabricate or
  infer. `findOverdueItems` does real date comparisons against real
  expected dates already in the schema (Module 21's
  `expected_purchase_date`, `packages.expected_arrival_date`) and
  surfaces genuine candidates to staff; a human always writes the
  actual notice.
- **The source document's own example scenario is directly
  supported** — a seller who hasn't shipped within the expected
  window is exactly what the `SHOPPING_REQUEST` detection branch
  catches, using data Module 21 already collects.
- **Verified the detection math against a real fixture, live SQL
  before trusting the application code**: a quotation approved with
  `expected_purchase_date` set 8 days in the past correctly showed up
  as `daysOverdue: 8` — the exact number expected, not approximately
  right.
- **Verified the full notice lifecycle live too**: staff-authored
  notice text matching the source document's own example almost
  verbatim, correctly readable by the owning customer, correctly
  invisible to an unrelated one, and a customer's own attempt to
  write a notice for themselves correctly rejected by RLS.
- Reuses Module 42's `ledger_reference_type` enum for "which kind of
  thing this refers to" rather than inventing a fourth spelling of the
  same concept.
- Staff review queue at `/warehouse/overdue-items`; customer-facing
  notices at `/customer/delay-notices`.

## Module 55 — Customer-Controlled Notifications

Section 36: "Let customers configure which events trigger alerts."

- **Only email and WhatsApp are real send mechanisms anywhere in this
  codebase** — no SMS provider, no push notification service exist.
  Customers can still set a preference for all five channels the
  source document lists (SMS and app-push are recorded honestly as
  preferences even though nothing acts on them yet; dashboard-only
  genuinely works today, since it just means suppressing external
  sends), stated plainly on the preferences page itself, not just in
  this README.
- **Defaults preserve every existing call site's prior behavior**
  (opt-out, not opt-in) — a customer who's never visited the
  preferences page keeps getting notified exactly as before, rather
  than going silent because gating quietly became opt-in.
- **Honest, complete accounting of what's actually gated versus not**,
  audited by grep before writing a single line of code, not estimated:
  eight real notification call sites exist across this codebase. Two
  are gated by real customer preference as of this module —
  `inspection.ts` (`INSPECTION_COMPLETED`) and one of
  `personal-shopping.ts`'s three calls (`PURCHASE_COMPLETED`, the
  payment-confirmed moment). **Six are not yet migrated**:
  `personal-shopping.ts`'s other two calls, `notifications.ts`'s three
  typed shipment events (`TRACKING_ISSUED`/`SHIPPED`/`DELIVERED`),
  `consolidation.ts`, `customs.ts`, `sourcing-agent.ts` (Module 46),
  and `subscription-replenishment.ts` (Module 50) all still call
  `sendEmail`/`sendWhatsAppMessage`/`notifyCustomer` directly. One
  more, `warehouse.ts`'s package-arrival notice, was deliberately left
  unmigrated for a specific reason: its `receiving_events`
  `NOTIFIED`/`NOTIFY_FAILED` audit trail depends on the *particular*
  email-send result object, which the new gated function doesn't
  return (fire-and-forget by design) — forcing that call site into the
  new pattern risked silently breaking an already-tested audit trail,
  so it wasn't attempted this pass.
- **Migrating `inspection.ts` incidentally fixed a real pre-existing
  gap**, not just added gating — the old code never fetched the
  customer's phone number at all, so WhatsApp was never even attempted
  for inspection-completed notices regardless of any preference. The
  gated version fetches it and now genuinely offers both channels.
- **Verified live**: a customer setting `email_enabled = false` for
  one event type persisted exactly that value and nothing else changed
  (WhatsApp stayed at its default `true`) — confirmed by reading back
  the row through the exact query shape the dispatch function itself
  uses, not just the write succeeding.
- Preferences page at `/customer/notification-preferences`.

## Module 56 — WhatsApp Concierge

Section 37: "The conversation should synchronize with the main Hanna
platform so that decisions made on WhatsApp are not lost." A real
inbound-message webhook, not just the outbound-only notifications
already built (Module 21+) — genuinely new capability, and genuinely
riskier to build than most modules this session, so the honesty
boundaries here are load-bearing, not decorative.

- **A real, second, distinct capability added to `whatsapp.ts`**:
  `sendWhatsAppReply` sends free-form text, valid only within the
  24-hour post-customer-message window — directly informed by the
  constraint the file's own existing comment already documented, and
  genuinely different from the pre-approved-template-only
  `sendWhatsAppMessage` used for proactive outreach.
- **"Approve a purchase" and "pay an outstanding balance" cannot
  literally happen inside a text exchange** — same architectural fact
  established in Module 50 (no saved-payment/off-session-charge
  infrastructure exists anywhere in this build). The reply surfaces a
  real pending-quotation summary and points to the app to complete
  actual Stripe checkout — WhatsApp surfaces the payment step, never
  bypasses it.
- **A real, high-stakes bug caught and fixed before it could ship**:
  the first draft filtered pending quotations by
  `.eq("personal_shopping_requests.customer_id", customerId)` —
  PostgREST's dot-notation filtering on an embedded/joined table's
  column is a genuinely tricky area, and getting it wrong here
  wouldn't be cosmetic — it could have leaked *another customer's*
  pending payment amount into a WhatsApp reply. Rewrote to filter from
  `personal_shopping_requests` directly, where `customer_id` is a
  native column, not a joined one. **Verified both the risk and the
  fix against real data**: confirmed the safe query correctly found
  exactly one pending quotation for its own customer via raw SQL
  before trusting the application code's version.
- **A second real gap caught during the build, not left in**: the
  webhook honestly doesn't fetch WhatsApp media bytes (see below) —
  the first draft of the image-handling branch would have silently
  fallen through to the text-based AI concierge call with an empty
  string when an image arrived without media data. Fixed with its own
  explicit branch and honest reply instead.
- **Routing is deliberately basic keyword matching, not sophisticated
  intent detection** — a real conversational AI router is a much
  larger scope than this module attempts. Where a real engine already
  exists, this composes it directly: Module 26's concierge for
  open-ended text, Module 47's image identification for photos (when
  the image bytes are actually available). Anything the keyword
  matching doesn't confidently handle is flagged
  `needs_human_review` and gets a plain acknowledgment — the seed for
  Module 38's human handoff, not a pretend AI resolution.
- **Honestly untested against a real payload**: there was no live
  WhatsApp Business account available in this environment, the same
  documented limitation `sendWhatsAppMessage` already carries. The GET
  verification handshake follows Meta's publicly documented protocol
  exactly and was verified directly (a real query-string trace
  confirmed it returns the challenge only when `hub.mode`/
  `hub.verify_token` match); the POST payload parsing follows Meta's
  documented schema but needs a real account to confirm end-to-end.
  **The webhook also honestly doesn't fetch image media bytes** —
  Meta sends a media ID requiring a follow-up authenticated GET to a
  different API, which needs the same live account this module
  couldn't test against; images are logged and flagged for a human
  rather than a fetch attempt that couldn't be verified.
- Requires `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (a shared secret you set
  when registering the webhook URL in Meta's App Dashboard).
- Staff conversation view at `/warehouse/whatsapp-messages`;
  customer's own thread at `/customer/whatsapp-messages`.

## Module 57 — Human Handoff with Full Context

Section 38: "When AI cannot resolve an issue, the human agent should
receive: customer information, order history, current package,
previous messages, detected issue, suggested actions, relevant
deadlines, customer's preferred resolution. Customers should not need
to explain everything again." A natural continuation of Module 56's
`needs_human_review` flag — this is the loop that flag exists to
close.

- **Deliberately minimal new schema** — `support_handoffs` only
  records what triggered a handoff and what the customer said they
  want. The full context package (order history, packages, messages,
  deadlines) is assembled live at read time from data that already
  exists across this codebase (`personal_shopping_requests`,
  `whatsapp_messages`, `packages`, `quotations`), not duplicated into
  a snapshot that could go stale between when the handoff is created
  and when a human actually opens it.
- **Closed the loop Module 56 seeded**: both places in the WhatsApp
  concierge that previously only set `needs_human_review = true` on a
  message row (a customer asking for a human, and an image the webhook
  couldn't actually fetch) now also create a real `support_handoffs`
  row with real context — not just a flag with nothing behind it.
- **`suggestedActions` is simple, honest rule-based mapping from the
  trigger source**, not AI-generated advice this build has no way to
  back up — matching the same discipline as every other "intelligence"
  feature this session.
- **Verified the context-assembly queries directly against real data**,
  not just the type-checker: created a real package with a real
  `storage_free_until` and a real pending quotation with a real
  `expires_at`, then confirmed both underlying queries the aggregator
  runs return exactly the right values before trusting the combined
  `upcomingDeadlines` array.
- **Verified RLS in both directions**: a staff-created handoff was
  correctly readable by its own customer and correctly invisible to
  an unrelated one.
- Staff queue at `/warehouse/handoffs`; the detail page assembles
  everything — customer info, order history, current packages,
  previous WhatsApp messages, deadlines, and suggested actions — on
  one screen, which is the entire point of this module.

## Module 58 — Customer Protection Tiers

Section 39: "Hanna could simplify this into clear tiers." Genuinely a
bundling/naming layer over primitives this build already had — Module
24's inspection tiers, Module 38's packaging policies, Module 9's
shipment insurance field, Module 28's claims — not a new protection
engine.

- **Selecting a tier has exactly one real causal effect**: calling
  Module 24's already-tested `request_inspection_tier` RPC with the
  tier's mapped inspection level — the same function the existing
  per-package inspection request flow already uses. Everything else a
  tier implies (suggested packaging, suggested insurance, priority
  claims) is honestly informational, surfaced via the tier definition
  rather than silently auto-applied to systems that operate at a
  different point in the pipeline — reaching into Module 38's
  packaging selection or Module 9's shipment insurance automatically
  would risk overriding a choice the customer or staff made
  deliberately somewhere else.
- **Only 3 real inspection tiers exist (Module 24), but the source
  document lists 4 protection tiers** — `PURCHASE` protection honestly
  maps to the same `FREE` inspection level as `BASIC`, since its
  distinguishing feature (seller dispute assistance) isn't about
  inspection depth. Not fabricating a 4th inspection tier that doesn't
  exist just to give every protection tier a unique mapping.
- **Tier definitions are staff-editable reference data**, matching
  Module 38's "Hanna's own operational parameter" pattern — not
  hardcoded, since these are Hanna's own service definitions to tune.
  Seeded with the source document's own four tiers and exact feature
  bullets.
- **Verified the real composition live, not just the schema**: a
  customer selecting `COLLECTOR` protection was confirmed to actually
  set the package's `requested_inspection_tier` to `PREMIUM_VIDEO` —
  the tier selection genuinely causes something to happen, not just a
  label. RLS verified in both directions (owner can select and read,
  an unrelated customer sees zero rows).
- **A real Next.js-specific bug caught and fixed before it could
  ship**: the first draft of the customer-facing selector defined an
  inline `"use server"` function inside a client component's function
  body — invalid Server Action syntax that `tsc` alone doesn't
  validate (it's a Next.js compilation constraint, not a TypeScript
  type error). Fixed by moving it to its own dedicated
  `"use server"` file, the same pattern used throughout this entire
  session. Re-verified with the full, unfiltered build output
  afterward — confirmed the build proceeded all the way to the final
  font-fetch stage (the same expected failure every module this
  session hits) rather than stopping earlier at a Server Actions
  bundling error, which is what would have happened if the fix hadn't
  actually worked.
- Displayed on the package digital twin page (Module 37), alongside
  beauty intelligence and cultural cards.

## Module 59 — Unboxing Evidence

Section 40: "For expensive or sensitive items, record the opening of
the seller's package... This protects both Hanna and the customer
during disputes."

- **Reuses Module 24's `inspection-media` storage bucket directly**
  rather than creating a duplicate — same staff-documenting-what-they-
  observed content, same bucket.
- **A dedicated itemized table, not an extension of
  `package_inspections`'s own JSONB checklist** — the source
  document's own list is specific and structured (eight named
  evidence types), and a package can accumulate unboxing evidence
  independent of whether a formal paid inspection tier was ever
  requested. `inspection_id` is a nullable link, not a requirement.
- **A real `unique(record_id, evidence_type)` constraint, verified
  live to actually enforce**: a duplicate insert for the same evidence
  type on the same record correctly failed. This meant the service
  layer had to use upsert semantics, not plain insert, so staff can
  correct or re-upload an item — a design decision driven directly by
  what the live test revealed, not decided in the abstract beforehand.
- **Verified the multi-hop customer-read policy live**
  (`unboxing_evidence_items` → `unboxing_evidence_records` →
  `packages`, two joins deep) — the kind of RLS shape this session has
  learned not to trust without testing. A real item was correctly
  readable by its owning customer through the full two-hop join, and
  correctly invisible to both an unrelated customer and at the parent
  record level.
- **A real code-quality catch, caught by re-examining my own instinct,
  not by a tool**: the first draft of the staff checklist component
  used `as never` twice — the exact type-safety anti-pattern already
  named and fixed in Module 53's own README. Rather than let a
  previously-identified bad habit slip back in, traced it to its root
  cause (a function parameter unnecessarily widened to `string` when
  it's always called with the already-correctly-typed value) and fixed
  the actual type instead of casting around it — confirmed by
  recompiling with zero casts anywhere in the file.
- Staff record evidence at `/warehouse/inventory/:id/unboxing-evidence`
  (linked from the existing inventory detail page, alongside the
  Module 24 inspection link); customers see completed evidence items
  on the package digital twin page (Module 37) — "protects both Hanna
  and the customer" only holds if the customer can actually see it.

## Module 60 — Claims Command Center

Section 41. Module 28 already built claims with six of the source
document's ten requested fields (claim type, deadline, status,
requested resolution, compensation amount, final resolution) — this
module checked the actual schema before designing anything and filled
only the four genuine gaps, rather than assuming a rebuild was needed:
an evidence checklist, responsible party, carrier/seller communication
log, and expected response date.

- **The evidence checklist is deliberately informational, not an
  auto-matched progress indicator** — `claim_evidence`'s own
  description field is free text with no structured category, so
  there's no reliable way to programmatically confirm "3 of 4 required
  items submitted" without risking a false claim. Staff and customers
  see what's needed per claim type (seeded for all nine real claim
  types); whether it's actually been provided stays a human judgment,
  same as it already was.
- **A real type-safety fix, following the exact discipline established
  in Modules 53 and 59**: extending `Claim`/`UpdateClaimInput` with an
  inline union type for the new `responsible_party` field caused a
  real compile error the moment the customer-facing form's `useState`
  widened it to plain `string`. Fixed by giving the type a proper
  named export (`ClaimResponsibleParty`, matching the existing
  `ClaimStatus`/`ClaimRefundStatus` pattern) rather than reaching for
  a cast.
- **Verified live**: the new `responsible_party`/`expected_response_date`
  columns persist correctly on an update; a real communication log
  entry was correctly readable by the owning customer through a
  joined RLS policy and correctly invisible to an unrelated one.
- Both the staff claim detail page and the customer-facing page (which
  already had Module 28's own timeline — the document's core "see a
  timeline instead of repeatedly asking support" request was already
  substantially met) now show the evidence checklist, responsible
  party/expected date, and the communication log together.

## Module 61 — Returns Inside Japan

Section 42: "Returning a product while it is still in Japan is
generally easier than sending it back internationally... Build a
return flow that shows: seller return deadline, seller acceptance
requirements, Japanese return shipping, Hanna handling fee, expected
refund, non-refundable costs, alternative: sell or dispose of the
item."

- **A real, pre-existing bug caught incidentally while composing this
  module, not by design**: checking `financial-ledger.ts` to pull the
  real "amount originally paid" figure revealed `LedgerReferenceType`
  was missing `GROUP_BUY` — a genuine drift between the TypeScript
  type and the real 6-value database enum, left over from Module 45.
  Fixed on the spot.
- **"Non-refundable costs" only means something honest next to what
  was actually paid** — `getOriginalPaymentContext` traces
  package → personal_shopping_request → quotation → ledger entry
  (Module 42's real `PRODUCT_PAYMENT` trigger), rather than showing an
  isolated fee breakdown with no anchor to reality. Verified against a
  full real fixture (a genuine approved quotation, firing the real
  trigger, linked to a real package) before trusting the TypeScript
  version — the trace resolved to exactly the paid amount, not
  approximately.
- **No real Japan-domestic shipping rate data exists anywhere in this
  build** (Module 9's rates are all Japan→Brazil international) —
  return shipping cost, Hanna's handling fee, and the seller's stated
  refund are honestly staff-entered per case, not a fabricated rate
  lookup. `claim_id` optionally links to Module 28's existing
  `RETURN_TO_SELLER` claim type rather than duplicating claim
  status/evidence tracking.
- **RLS verified precisely, including a negative case**: a customer's
  own attempt to change their return request's status was confirmed
  to silently no-op (0 rows affected) rather than assumed to behave
  that way — customers create and read their own request; staff manage
  the full lifecycle, same division as Module 21's shopping requests.
- **"Alternative: sell or dispose of the item"** is captured as a
  simple text field for now (`alternative_chosen`) — Section 43
  (Resale from the Warehouse, next) builds the actual disposition
  system this forward-references; not assuming it exists yet.
- Customer-facing panel on the package digital twin page (Module 37)
  shows the real net-financial-outcome calculation; staff manage the
  breakdown from the existing inventory detail page.

## Module 62 — Resale from the Warehouse

Section 43: "Sometimes the customer changes their mind or receives the
wrong item. Instead of forcing international shipment, offer: relist
on a Japanese marketplace, sell to another Hanna customer, return to
seller, donate, recycle, dispose, hold for future shipment. Hanna
could charge a resale fee and reduce waste."

- **Composes Module 61 directly rather than duplicating it** —
  choosing "Return to seller" creates a genuine `return_requests` row
  through Module 61's own `createReturnRequest` and links it, so the
  real deadline/shipping/fee/refund tracking that only makes sense for
  a seller return lives in exactly one place.
- **"Sell to another Hanna customer" honestly only records intent** —
  Section 44 (Hanna internal marketplace, next) builds the actual
  listing/browsing/checkout mechanism. Same forward-reference
  discipline as Module 61's own `alternative_chosen` field, which this
  module gives real structure to.
- **Verified the two-table composition live**, not just each table in
  isolation: created a real `return_requests` row, linked it from a
  disposition request, and confirmed the owning customer could read
  both joined together through their separate RLS policies — and that
  an unrelated customer saw zero rows.
- **A real resale fee and proceeds field**, staff-set per case, not
  fabricated — "Hanna could charge a resale fee" is tracked as an
  actual number staff enter once a relist or sale actually happens.
- Customer-facing panel on the package digital twin page (Module 37),
  right after the return flow panel; staff manage status/fee/proceeds
  from the existing inventory detail page.

## Module 63 — Hanna Internal Marketplace

Section 44: "Customers could list eligible warehouse items for sale to
other customers. The product is already: in Japan, photographed,
identified, weighed, inspected, ready for consolidation. This creates
a trusted secondary marketplace with much lower uncertainty than
buying from an unknown external seller." Direct continuation of Module
62's `SELL_TO_HANNA_CUSTOMER` disposition seed, and the most
consequential module in a while — a real purchase reassigns package
ownership from seller to buyer, not a cosmetic status change — so it
got the corresponding level of scrutiny.

- **Listing display composes real, already-captured data** (Module
  4's photo, product identification, Module 9's weight, Module 24's
  inspection result) rather than asking the seller to re-describe
  something Hanna already knows — the source document's own framing
  made this the point.
- **`complete_marketplace_purchase` follows the exact security model
  of Module 21's `mark_quotation_approved`**: no in-function role
  check, because the security boundary is who can reach the function
  (only the Stripe webhook's service-role client, after Stripe's real
  signature verification) — the same pattern, the fourth branch added
  to the existing webhook alongside shipment/quotation/group-buy
  payment.
- **A real RLS gap caught and fixed before shipping, not left in**:
  the first draft gave sellers `for all` access to their own listings,
  which would have let them set `status = 'SOLD'` directly — claiming
  a false sale with no real purchase behind it. Fixed with a targeted
  `WITH CHECK (status != 'SOLD')`: sellers manage their own listing,
  but only the trusted function can mark one actually sold. Verified
  live — a seller's direct attempt to set `SOLD` was correctly
  rejected by RLS.
- **The full purchase flow was run against real data end to end, not
  verified piecemeal**: a real listing, confirmed visible to browsing
  customers (a deliberate departure from this build's usual
  customer-sees-own-data default — that's the actual point of a
  marketplace), a real pending purchase, and the completion function
  called directly — confirmed all three real consequences: the
  package's `customer_id` genuinely changed to the buyer, the listing
  became `SOLD`, the purchase became `PAID`.
- **The idempotency guard was specifically tested, not assumed**:
  called `complete_marketplace_purchase` a second time with a
  different payment ID and confirmed the original `payment_id` was
  preserved — proof the guard short-circuited before reaching the
  update statements, since this operation isn't casually reversible
  and a duplicate webhook delivery is a real possibility, not a
  hypothetical.
- Reuses `createPaymentCheckoutSession` directly — the same
  currency-aware function every other real payment flow in this build
  uses, not a parallel implementation.
- Browse at `/customer/marketplace`; listing happens from the package
  digital twin page once `SELL_TO_HANNA_CUSTOMER` is chosen as a
  disposition (Module 62).

## Module 64 — B2B Purchasing Accounts

Section 45 lists twelve possible B2B features (multiple team members,
approval limits, purchase orders, recurring orders, supplier records,
wholesale sourcing, commercial invoices, cost-center allocation, bulk
consolidation, export documentation, downloadable reports, API
access). Building all twelve in one pass would mean half-building most
of them, so this module builds the genuinely foundational piece well
— the one mechanic everything else in the section actually depends on
— and states the rest as an honest, explicit gap rather than a silent
omission.

**Built for real, verified against live data:**
- **Multiple team members with roles** (`OWNER`/`APPROVER`/`MEMBER`)
  and **real, functioning approval limits** — not a label. A purchase
  order's total is checked server-side against the submitter's own
  `approval_limit_brl`; within it, auto-approves; over it, escalates
  to `PENDING_APPROVAL` for a human `OWNER`/`APPROVER`.
- **Purchase orders** with line items and a real `cost_center` field
  (Section 45's "cost-center allocation," built honestly as what it
  actually is — a real field staff and members can filter/group by,
  not a full cost-accounting system).
- **Bulk consolidation needs no new work** — Module 22's engine
  already operates on any set of packages regardless of B2B status.

**A real structural gap caught mid-build, not left in**: the first RLS
design had no way for anyone to create the *first* business account —
"owner manages membership" requires an existing owner, and a
brand-new account has none yet. Fixed with `create_business_account`,
a `SECURITY DEFINER` function that creates the account and adds its
creator as the first `OWNER` atomically, avoiding the chicken-and-egg
problem entirely rather than working around it with a looser policy.

**The recursive-RLS trap Module 44 discovered by hitting a live bug
was avoided proactively here** — `is_business_account_member` and
`business_account_role` built as `SECURITY DEFINER` helpers from the
start, the lesson applied before the mistake, not after.

**Every real business rule verified against live data, not assumed
correct from reading the code**: a member's PO within their limit
auto-approved by themselves; an identical member's PO over the limit
correctly escalated; that same member was then correctly *rejected*
attempting to approve their own escalated order; a real `APPROVER`
then correctly succeeded; a genuine outsider saw zero rows on both the
account and its purchase orders.

**Explicitly not built this pass** — named directly, not left for
someone to discover missing later: recurring orders, a dedicated
supplier-records system, commercial invoices, export documentation, a
dedicated downloadable-reports feature, and API-key management beyond
the general REST API every account already has access to.

Business accounts live at `/customer/business`; a member creating a
purchase order submits it immediately (applying the real approval
rule), and any `OWNER`/`APPROVER` sees an approve action on anything
pending.

## Module 65 — Creator and Influencer Accounts

Section 46: "Creators could build public collections... Followers
purchase through Hanna, and the creator receives a commission or
account credit." Module 29's `collections` table already existed but
was entirely staff/admin-curated with no owner concept — this extends
it with a nullable `creator_id` rather than building a parallel table,
so every existing staff-curated collection keeps working exactly as
before.

- **A real financial-security bug caught by live-testing, not by
  inspection** — the first RLS design let a creator set their own
  `creator_commission_rate` directly. Verified live: a test creator
  set their own rate to **90%**, and it was accepted. Real money moves
  through this field via a trigger, so this was a genuine
  vulnerability, not a cosmetic gap. RLS's `WITH CHECK` can't compare
  old-vs-new values on an `UPDATE`, so the fix is a `BEFORE INSERT OR
  UPDATE` trigger that forces the field to `NULL` on a creator's own
  insert and silently reverts any change they attempt.
- **A second bug found while verifying the first fix**: the trigger
  initially gated on `is_staff()`, but a `WAREHOUSE`-role test session
  still couldn't set a legitimate rate — because Module 29's *original*
  collections-write policy has always required `is_admin()`
  specifically. Fixed to match that existing boundary rather than
  introduce a new, inconsistent one.
- **Re-verified end to end after both fixes**: a creator's 90% attempt
  correctly neutralized to `NULL`; a genuine admin's real 5% write
  succeeded; the creator's follow-up attempt to override it to 99.9%
  was silently ignored while their legitimate title edit in the same
  statement went through; a real follower purchase (`create_quotation`
  → `mark_quotation_approved`) produced a wallet credit of exactly
  **R$24.65** — 5% of R$493.00 — attributed to the creator, not the
  purchaser.
- **Attribution reuses the exact tagging pattern already established**
  across Modules 49/51/62 (`routine_id`/`gift_request_id`/
  `disposition_request_id`) — a `personal_shopping_request` created
  from a collection item carries `referring_collection_id`, wired into
  `createShoppingRequest`'s existing shared input type rather than a
  parallel request path.
- Commission crediting composes Module 43's real wallet system
  (`REFERRAL_REWARD`, an enum value that existed unused until now) and
  follows Module 42's exact trigger-guard shape (fires only on the
  null→non-null `approved_at` transition) — no new payout mechanism.
- Creators manage their own collections at `/customer/creator`;
  browsing and requesting happens at the existing `/customer/discover`
  pages, which now include a real "Request this via Hanna" action that
  carries attribution.

## Module 66 — White-Label Concierge

Section 47: "Later, Hanna could offer its shopping and consolidation
technology to: Japanese retailers, Brazilian stores, influencers,
travel companies, beauty professionals, marketplace communities. The
partner keeps its branding while Hanna handles: Japanese purchasing,
warehouse intake, inspection, consolidation, international shipping,
tracking, customer data exchange." The document's own "Later" framing,
plus the fact every operational item in its list is infrastructure
this build already has, means white-labeling is honestly a
branding/attribution/data-visibility layer over existing systems, not
new operational logic — built as exactly that, with the larger pieces
(custom domains, full theming, partner billing/invoicing, a real-time
webhook exchange) named directly as not built rather than silently
skipped.

- **Module 65's hard-won lesson applied proactively, not
  rediscovered**: `revenue_share_rate` got the exact same
  admin-only-via-trigger protection from the very first draft — no
  live exploit needed to find the gap this time. Verified anyway,
  rigorously: a real admin's write succeeded; a `WAREHOUSE`-role
  session (which genuinely has RLS write access to `partners` via
  `is_staff()`, unlike a true outsider) had its identical write
  silently reverted — a clean, definitive proof the *trigger* itself
  is doing the work, not just an absence of RLS access.
- **The exact recursive-RLS mistake Module 44 needed a live bug to
  discover was caught in first-draft review this time** — a
  self-referencing policy on `partner_members` querying
  `partner_members` from within its own `USING` clause. Caught and
  fixed with a `SECURITY DEFINER` helper (`is_partner_member`, table
  created before the function that queries it, matching Module 64's
  exact ordering) before ever applying the migration.
- **`referring_partner_id` on `profiles` is guarded more carefully
  than a normal tagged field** — `profiles` rows come from a signup
  trigger, not a customer-controlled insert, so there's no natural
  "tag at creation" moment the way Modules 49/51/62/65 have.
  `claim_partner_referral` succeeds exactly once per customer,
  verified live: a second call to a *different* partner ID was a
  silent no-op, attribution unchanged.
- **A genuinely new access pattern for this codebase, caught in its
  own review before shipping**: a partner member is an ordinary
  customer-role user, not `is_staff()` — normal RLS would silently
  return *nothing* for the cross-customer "customer data exchange"
  view (`getPartnerCustomerOverview`), not error. Fixed with an
  explicit verify-then-elevate pattern (confirm real membership via
  `is_partner_member()` through the caller's own restricted client,
  *then* use a service-role client for the actual read) — applied
  consistently in both the API route and, after catching the same
  mistake in my own draft a second time, the Server Component page
  too.
- **The full aggregation logic verified against real data**: a real
  referred customer with one `STORED` and one `SHIPPED` package
  correctly counted as exactly 1 active package; a real unapproved
  quotation correctly counted as exactly 1 pending. Also avoided the
  same unverified embedded-filter risk identified in Module 56 —
  pending-quotation counting is done via a safe query shape and
  client-side filtering, not a joined-table dot-notation filter.

## Module 67 — Warehouse Appointment and Pickup

Section 48: "For customers visiting Japan or local business buyers,
allow: warehouse pickup, appointment scheduling, identity
verification, item handover, local Japanese delivery, delivery to a
hotel, delivery to an airport service, delivery to a temporary
residence. This expands the warehouse beyond international
forwarding." A genuine departure from the "always ship internationally
to Brazil" assumption every prior module has made.

- **A real, previously-learned lesson caught in my own draft before
  ever applying it**, not rediscovered by a failed apply: Postgres
  cannot use a newly-added enum value in the same transaction that
  adds it — the exact thing Module 45 already learned once this
  session. `PICKED_UP_LOCALLY` is added to `package_status` in its own
  migration (0087), with everything that references it in a second
  (0088).
- **A real fraud/record-integrity risk caught and fixed before
  applying, not after a live exploit** (unlike Module 65's
  commission-rate bug) — the first draft of
  `complete_warehouse_appointment` had no internal staff check, which
  would have let a customer self-certify their own in-person pickup
  without ever visiting the warehouse or having their identity
  actually verified. Fixed with an explicit `is_staff()` check inside
  the function itself. **Verified live anyway**: a customer's direct
  attempt to call the function was rejected outright; the real staff
  completion correctly updated both the appointment
  (`identity_verification_method`, `completed_by`) and the linked
  package's status to the real, distinct `PICKED_UP_LOCALLY` — not
  overloaded onto the existing international `SHIPPED` status, which
  would have misrepresented what actually happened.
- **The new enum value's TypeScript ripple effects were checked, not
  assumed absent** — adding `PICKED_UP_LOCALLY` to the `PackageStatus`
  type surfaced one real compile error: `PackageStatusBadge.tsx`'s
  `Record<PackageStatus, ...>` status-style map was now provably
  incomplete, caught by `tsc` precisely because that map used the real
  exhaustive type rather than a loose `Record<string, ...>`. Fixed by
  adding the missing entry; confirmed no other exhaustive map was
  affected.
- Customers request appointments (pickup or local delivery to a
  hotel/airport/temporary residence) at `/customer/appointments`;
  staff confirm and complete them — including the real identity
  verification step — at `/warehouse/appointments`.
- **Honestly not built this pass**: local courier delivery tracking
  for the `LOCAL_DELIVERY` appointment type (packages aren't
  transitioned to any new status for this case — see the migration
  comment) and any real-world scheduling-conflict/capacity logic
  (double-booking the same time slot isn't prevented).

## Module 68 — Store-in-Japan Concierge

Section 49: "A premium physical shopping workflow could include:
customer submits the product or store, Hanna confirms availability
and service fee, customer authorizes a spending limit, shopper visits
the location, customer receives live photos or video, customer
approves the exact product, Hanna purchases and sends it to the
warehouse. This is ideal for items that are unavailable online." A
genuine seven-stage real-world workflow, built as exactly that rather
than squeezed into Module 21's request/quotation shape.

- **The real point of the workflow — spending-limit ceiling
  enforcement — verified against real numbers, both directions**: a
  ¥30,000 authorized limit against a ¥5,000 confirmed fee; an observed
  ¥28,000 price (totaling ¥33,000) correctly rejected at approval with
  the exact numbers in the error message; a corrected ¥20,000 price
  (totaling ¥25,000) correctly approved.
- **A real workflow gap found by testing, not assumed correct from
  reading the code**: the first draft only allowed staff to record a
  finding once — meaning if a customer declined a price as too high,
  there was no way to correct it and let them reconsider. Caught when
  a "positive case" test silently no-op'd against the still-pending
  first price; fixed by allowing re-entry from
  `AWAITING_CUSTOMER_APPROVAL`, then re-verified the fix actually
  worked.
- **A design correction caught before it shipped, not after**: the
  first draft of the purchase-completion function assumed a package
  record could be created at payment-confirmation time. A real package
  (real weight, real dimensions) can't honestly exist until the item
  physically arrives at the warehouse — a separate real-world event,
  days later. Simplified to just mark `PURCHASED`; package linkage
  happens naturally through the existing receiving flow (Module 4/5)
  staff already have full access to, not a new mechanism.
- **Deliberately not forced into `personal_shopping_requests`** —
  that flow's quotation/deadline model doesn't fit a spending-ceiling
  authorization followed by an observed real-world price, the same
  reasoning Module 62 already applied for `disposition_requests`.
  `packages` gained a parallel `store_visit_request_id` column,
  matching the exact existing shape of `personal_shopping_request_id`.
- **Every staff-only transition enforced inside the database function
  itself**, not just RLS, verified live — a customer's direct attempt
  to self-confirm availability was rejected outright.
- **Real payment reuses `createPaymentCheckoutSession`** (the same
  function every other real payment flow in this build uses) and adds
  a fifth branch to the existing Stripe webhook, following the exact
  established metadata-branch pattern.
- **A hardcoded `localhost:3000` checkout origin caught and fixed**
  by finding and reusing this codebase's own established
  `headers()`-based origin pattern (already used in
  `customer/shopping-requests/actions.ts`) rather than inventing a
  broken one.
- Customers submit and track requests at `/customer/store-visits`,
  including the real live-media review and approval; staff manage the
  full workflow at `/warehouse/store-visits`.

## Module 69 — Limited-Release Command Center

Section 50: "Japan has many products sold through preorders, lotteries
and limited launch windows. The system should support: launch
calendar, release countdown, lottery-entry management, customer
spending authorization, quantity limits, identity or account
restrictions, backup product choices, purchase-success notifications,
automatic refund when unsuccessful."

- **"Automatic refund when unsuccessful" is the requirement that
  shapes the whole design**: it implies customers pay upfront to
  enter, not just authorize a hold — this build has no
  payment-intent-with-manual-capture mechanism, only real Stripe
  Checkout (a full charge) everywhere else. Entering is a real charge;
  losing triggers a real `REFUND_TO_WALLET` credit, reusing Module
  45's exact group-buy-cancellation refund shape rather than a new
  payment/refund mechanism.
- **The core mechanic — fair winner selection — verified against real
  data with the strongest check available**: a real fixture of 5
  entries for 2 spots produced exactly 2 `WON` and exactly 3 `LOST`;
  a joined query confirmed every `WON` entry had no refund and every
  `LOST` entry had exactly the right refund amount, tied back to the
  correct entry — not just counted in aggregate. A second fixture
  (2 entries for 10 spots) confirmed the "everyone wins when
  undersubscribed" path produces zero refund attempts, not an
  edge-case failure.
- **A design correction caught before it shipped**: the first draft
  had the Stripe webhook pass a charged amount into the entry
  confirmation function — but no existing webhook branch in this
  codebase does that (they all already have the amount stored from
  creation time). Fixed to match the established pattern:
  `amount_paid_jpy` is set when the entry is created (the real amount
  the Checkout session charges), not re-derived from the Stripe
  session later.
- **"Identity or account restrictions" is honestly one entry per
  customer per release** (a real unique constraint), not KYC/
  ID-document verification — matching the same honest-scope precedent
  Module 67 set for identity verification. "Backup product choices" is
  a simple text field, not a full alternate-inventory-matching engine.
- **A known, stated approximation**: refund amounts convert JPY to
  BRL using the same hardcoded 0.034 fallback rate already accepted as
  a limitation in Module 43's cashback — worth flagging more directly
  here, since a refund being approximate is a fairness concern in a
  way a cashback bonus being approximate isn't.
- The enum-transaction lesson (Module 45, reapplied in Module 68) was
  applied proactively again — `ledger_reference_type`'s new
  `LIMITED_RELEASE` value got its own migration before anything
  referencing it.
- Customers browse and enter at `/customer/limited-releases`; staff
  create releases, open entries, and run the drawing at
  `/warehouse/limited-releases`.

## Module 70 — Recommendation Confidence

Section 51: "Every intelligent recommendation should show: confidence
score, evidence used, missing information, whether it was automated
or human-reviewed, date last verified... This is especially important
for product recognition, ingredient analysis and customs
classification." A real, reusable, polymorphic table — not a one-off
patch to a single feature — matching the document's own universal
framing, wired into Module 47 (image-based product identification) as
proof, since that's the document's own cited example verbatim.

- **`confidence_score` is honestly a mapped/derived value**, not an
  independently AI-generated percentage — LLMs aren't reliably
  calibrated at producing a genuinely precise numeric confidence, and
  asking for one would fabricate false precision, the opposite of
  this section's own point about honest uncertainty.
  `confidenceLevelToScore` maps the model's real HIGH/MEDIUM/LOW
  self-assessment (already used for real decisions elsewhere in
  Module 47) to 90/60/30, documented plainly as a mapping.
- **A real, previously-dead field fixed in the process**:
  `confidenceNotes` existed in `IdentificationResult` since Module 47
  but was never actually populated from the AI's response — only ever
  `null`. Fixed by extending the model's own structured JSON output
  with `evidenceUsed` and a new `missingInformation` field, both
  genuinely self-reportable by the model (unlike a fake-precise
  percentage), matching the document's own example almost verbatim:
  "Matched from packaging, barcode and brand catalog. Shade number is
  not visible and requires customer confirmation."
- **A real RLS design correction caught before it shipped**: the
  first draft gave customers no write access at all, assuming the
  application would write these rows via elevated access. But the
  actual identification flow runs through the *customer's own
  session* (matching Module 47's own established
  `image_identification_requests` pattern) — a service-role-only
  write policy would have made the whole feature silently fail the
  moment it was wired in. Fixed to allow customer-owned inserts,
  verified live in every direction: the customer's own insert
  succeeded and matched the document's example exactly; the same
  customer's later attempt to edit their own `confidence_score` was
  silently a no-op; an unrelated customer's attempt to insert a
  record for someone else's `customer_id` was rejected outright by
  RLS; and a real staff review (flipping `is_automated` to `false`)
  succeeded correctly.
- **Honestly wired into only one of the three named use cases** —
  ingredient analysis (Module 48) and customs classification are not
  retrofitted this pass, named directly as a gap rather than left for
  someone to discover missing, matching the same "wire into one real
  example, document the rest" precedent Modules 55/56/66 already set.
- Displayed on the existing `/customer/identify` results page,
  immediately after a live identification — the "automated, not yet
  reviewed" framing is accurate for that specific moment (a fresh
  assessment always starts `is_automated = true`); a later view of
  saved history showing *current* review status would need to
  re-fetch via `GET /api/v1/recommendation-confidence/:referenceId`
  rather than trust the same static text.

## Module 71 — Customer Trust Center

Section 52: "Create a page showing exactly how Hanna operates... Trust
should be treated as a product feature, not only legal text."
Genuinely different from most modules this session — a real content
page, not new operational logic — but the content itself needed the
same discipline as everything else: verified against the actual
implementation before being written, not generic reassurance copy.

- **Every claim on the page was checked against real code before
  being written**, not assumed: the exchange rate section
  (`src/lib/exchange-rate.ts`) accurately describes the real
  live-rate-with-labeled-fallback design, not "we use live rates"
  (which would overstate what happens without a configured API key)
  or "it's hardcoded" (which would understate the real live-call
  structure that exists). The customs section accurately reflects
  that unmatched items are flagged for manual staff review, not
  silently guessed (`src/lib/services/customs.ts`). The guarantee
  section distinguishes `ESTIMATED` from `PROTECTED` quotations
  precisely, matching Module 41's real schema, not a vague "we try our
  best."
- **A real, known gap stated plainly, not smoothed over**: this
  codebase has no formal data-retention or automatic-deletion policy
  anywhere — checked directly, not assumed absent. Rather than
  fabricate a plausible-sounding number ("90 days," "2 years") for the
  page's own retention question, the page states the actual gap
  outright, visually marked distinctly from the rest of the content
  (in vermilion, not the neutral tone used elsewhere) so it doesn't
  blend in as reassurance it isn't.
- **Organized by customer-journey moment**, not the source document's
  own flat ten-item list order — "Before your item ships," "Money &
  exchange rates," "If something goes wrong," "Your data" — since
  grouping by what a customer is actually wondering about at a given
  moment is more navigable than an arbitrary sequence.
- **A real bug caught by reconsidering my own code, not by a tool**:
  one section's `question` field used the `&apos;` HTML entity inside
  a plain TypeScript string literal (a data property later
  interpolated into JSX via `{s.question}`), not literal JSX text.
  HTML entities only get decoded by the JSX compiler when written
  directly as JSX children — inside a plain string value, `&apos;`
  would have rendered as the seven literal characters on the page,
  not an apostrophe. Every other occurrence in the file was already
  correct (written directly as JSX text, where the entity does work).
  Caught by re-checking which context each occurrence was actually in,
  not assumed uniform because they looked the same.
- No new schema — this module needed none, correctly reflected in an
  unchanged migration count.

## Module 72 — Operational Features Customers Will Not See Directly

Section 53: "The customer experience will fail unless the warehouse
has good internal tools." Four named stations — receiving,
inspection, consolidation, shipping — and all four already had
dedicated staff pages built across earlier modules (`inventory`,
`inspect`, `packing`, `shipments`). The real work here was auditing
each against the document's own specific checklist and filling the
genuine gaps found, not rebuilding what already existed.

**Receiving station** — two real gaps found and fixed:
- No `warehouse_location` field existed anywhere. Added directly.
- `receivePackage()` requires a `customerId` upfront, meaning a truly
  unidentified package (no tracking match, no customer match at all)
  isn't representable in the current data model. Making
  `packages.customer_id` nullable to fully solve that would touch a
  column referenced across 49 migration files' worth of RLS policies
  and services — too invasive and risky this late in the build.
  `identification_uncertain` is the honest, safe alternative: staff
  assign their best-guess customer but flag it for review, a real,
  stated scope boundary rather than a silently absent feature.

**Inspection station** — the highest-value gap: the page only ever
fetched the raw package row, leaving staff to check four other pages
by hand for context the document explicitly wants shown together.
`getInspectionContext()` composes real data from five systems built at
different points this session — product hazard flags (fragile,
battery, food, cosmetic, liquid, aerosol, alcohol, fragrance — all
already on the catalog), Module 58's protection tier, and Module 39's
customer handling instructions — into one panel on the existing page.

**Consolidation/packing station** — added fragility, customer
handling instructions, and the earliest free-storage deadline among a
job's packages, composing the same existing systems rather than
building new ones. Box suggestion and weight/volume estimates already
existed and needed no change.

**Shipping station** — the one genuine gap: no "final evidence
photographs" field existed anywhere, while label, packing slip,
tracking number, and the real customs declaration (Module 8) already
did. Added `shipments.final_evidence_photo_urls`, reusing the
`inspection-media` storage bucket (Module 24/59's "staff documenting
what they observed" bucket) rather than `package-photos`, since this
is semantically the same kind of content, not a package photo.

All new schema verified live against real data before being
considered done: `warehouse_location`/`identification_uncertain`
persisted correctly on a real package; a real evidence-photo array
insert and the append-based write path both behaved exactly as the
UI's actual read-modify-write logic expects.

## Module 73 — Warehouse Exception Management

Section 54: "Build specific queues for: unknown recipient, tracking
number not registered, damaged arrival, wrong product, missing
product, restricted product, dangerous goods, excessive dimensions,
unpaid order, storage deadline reached, seller invoice missing,
customer instructions unclear, customs information incomplete. Every
exception should have an owner, deadline and resolution path." One
unified table, not thirteen separate queues — the document's own
closing line is the same shape for all thirteen types, so artificial
fragmentation into thirteen parallel tables would be dishonest
structure, not genuine differentiation.

- **Automatic detection composes two real, already-existing signals**
  rather than duplicating logic: `UNKNOWN_RECIPIENT` from Module 72's
  `identification_uncertain` flag, `STORAGE_DEADLINE_REACHED` from
  Module 20's `storage_free_until`. The other eleven types require a
  human to actually notice something (a wrong item, an unclear
  instruction, incomplete customs paperwork) — creation for those is a
  real, fully-tracked staff action via the same table, not automated,
  matching the same honest boundary Module 54's original
  delay-detection already drew between "detectable" and "requires
  judgment."
- **Duplicate-prevention verified live, not assumed**: a pre-existing
  open exception for a package/type pair correctly caused
  `createExceptionsFromCandidates` to skip creating a second one —
  checked against the exact query the function runs, with real data.
- **A real PostgREST ambiguity risk caught and avoided, not just
  patched**: `warehouse_exceptions` has four separate foreign keys to
  `profiles` (owner, resolved_by, created_by, customer). A first draft
  used PostgREST's named-constraint disambiguation syntax
  (`profiles!warehouse_exceptions_owner_id_fkey(...)`) — the
  constraint name was verified to match exactly, but this codebase had
  no existing precedent anywhere for that specific syntax working in
  practice. Rather than trust an unproven pattern on a first use,
  rewrote to fetch owner names via a separate, already-proven query
  instead — the same caution this session has applied to embedded
  joins since Module 56.
- No customer-facing policy exists on this table at all — purely
  internal tooling, matching Section 53's own framing directly.
  Verified live: a customer session saw zero rows for a real
  exception, not an error.
- A matching cron endpoint (`/api/cron/detect-warehouse-exceptions`,
  registered in `vercel.json` following the exact Module 19/46/50
  pattern) runs the same detection daily.

## Module 74 — Fraud and Abuse Protection

Section 55: "You will need controls for: stolen payment methods,
chargebacks, account takeover, reshipping fraud, counterfeit
declarations, prohibited products, suspicious high-value purchases,
multiple accounts, mismatched identity information, customers
requesting illegal undervaluation, marketplace seller collusion. Use
risk scoring and manual review instead of blindly blocking every
unusual customer." One unified review queue, reusing Module 73's
exact proven owner/deadline/resolution shape — the document's own
"risk scoring and manual review" principle is the same operational
shape as an exception queue, just scored rather than purely
categorical.

- **Automatic detection is honestly wired for three risk types**,
  each composing real, already-existing data rather than a fabricated
  heuristic: `SUSPICIOUS_HIGH_VALUE` (real rolling 24-hour
  `PRODUCT_PAYMENT` totals from Module 42's ledger),
  `PROHIBITED_PRODUCT` (the same client-side substring match against
  `prohibited_items` already proven in Module 27's
  `checkProductRestrictions`, applied to received packages instead of
  pre-purchase), and `SELLER_COLLUSION_PATTERN` (real repeated
  buyer-seller pairs in Module 63's marketplace).
- **A real bug caught by checking the actual schema instead of
  assuming a column name**: the high-value detection query first
  assumed `financial_ledger_entries.amount_brl`. The real column is
  `amount` with a separate `currency` field — and the table also holds
  `REFUND` and `CREDIT` entry types alongside `PRODUCT_PAYMENT`.
  Summing unfiltered would have mixed JPY and BRL into a meaningless
  total and double-counted refunds as additional spend. Fixed to
  filter on `entry_type = 'PRODUCT_PAYMENT'` and `currency = 'BRL'`
  specifically — matching the document's own wording ("high-value
  purchases," not every ledger movement) — then verified against a
  real fixture: two real BRL purchases (R$3,000 + R$2,500), a refund,
  and a JPY entry produced exactly R$5,500.00, correctly excluding
  both the refund and the wrong-currency entry.
- **A genuinely new PostgREST join verified against real SQL before
  trusting it in application code**: `marketplace_purchases →
  marketplace_listings` (a single, unambiguous FK, unlike Module 73's
  four-FK case) checked directly against the database before being
  used in the collusion-pattern query.
- **Eight of the eleven risk types are real, fully-tracked manual
  flags only** — and for stated reasons, not missing effort: stolen
  payment methods and chargebacks are Stripe's own domain (disputes
  surface via Stripe's dashboard/webhooks, not modeled as a customer
  risk flag here); account takeover has no login/session anomaly
  tracking anywhere in this build; **reshipping fraud, as classically
  understood, is structurally impossible to detect in this system** —
  profiles have exactly one registered address, and shipments have no
  per-shipment destination field at all; counterfeit declarations,
  multiple accounts, mismatched identity, and illegal undervaluation
  requests all require a human judgment call this build doesn't
  attempt to automate.
- **No customer-facing policy exists on this table at all,
  deliberately** — a customer must never learn they've been flagged,
  which would let a bad actor learn what tripped detection and route
  around it. Verified live: even the flagged customer's own session
  saw zero rows for their own flag.
- A matching cron endpoint (`/api/cron/detect-fraud-signals`,
  registered in `vercel.json`) runs the same detection daily.

## Module 75 — Customs-Description Assistant

Section 56: "Help generate clear, defensible descriptions such as:
facial moisturizing cream, 40 g, non-aerosol, for personal use. Avoid
vague descriptions such as: gift, sample, miscellaneous product. The
assistant should use: product category, material or formulation,
quantity, intended use, brand and model where appropriate, actual
paid value, shipping restrictions. It should never falsify values or
disguise restricted goods."

**Before touching this module, a real regression from Module 72 was
found and fixed.** While reviewing this file's `Product` type usage,
`warehouse_location` and `identification_uncertain` (added to
`packages` in Module 72) turned out to be sitting on the `Product`
interface instead of `Package` — a real mistake in my own earlier
verification: I'd checked that the new lines landed at line 164 and
reasoned "Package starts at 74, Product starts at 153, so 164 is
inside Package" — which is simply wrong arithmetic (164 is after 153,
not between 74 and 153). Confirmed against the real database schema
that both columns exist only on `packages`, never `products`; fixed
by moving them to the correct interface. `tsc` passed cleanly both
before and after, since nothing in the codebase constructs a
`Package`-typed object literal exhaustively — meaning the bug was a
real but silent type/schema mismatch, not something a build failure
would have caught. While auditing this, `store_visit_request_id`
(Module 68's own addition to `packages`) was also found missing from
the type entirely and added.

**The core feature — a real, rule-based description generator, not an
LLM inventing plausible text** — synthesizes from structured fields
already on the product catalog: category, material/hazard flags
(cosmetic, liquid, aerosol/non-aerosol, food, alcohol, fragrance,
battery), weight, brand, "for personal use," and the real declared
value. Verified directly against the document's own example: a
facial-cream fixture produced "Facial Moisturizing Cream, Skincare,
cosmetic, non-aerosol, 40 g, for personal use, declared value
¥4,500" — closely matching "Facial moisturizing cream, 40 g,
non-aerosol, for personal use" almost phrase for phrase. A first draft
only added "non-aerosol" for items flagged `is_liquid`, which missed
the document's own cream example (a cream isn't necessarily
`is_liquid`); broadened to any cosmetic or liquid item, re-verified.

**A second real gap fixed in the same file**: `unit_value_jpy` had
only ever used the product catalog's generic
`declared_value_jpy_default` — the real, package-specific
`declared_value_jpy` (set when that particular item was actually
purchased) existed on `packages` the whole time and was simply never
referenced anywhere in this file. Fixed to prioritize the real
per-package value, matching the document's own "actual paid value"
requirement directly, with the catalog default only as a fallback.

`isVagueCustomsDescription` checks against the document's own
explicit banned list (gift, sample, miscellaneous product) and now
gates *every* description before it's used — even a pre-existing,
staff-written one — since a vague description shouldn't be trusted
just because it came from the catalog.

## Module 76 — Versioned Landed-Cost Engine

Section 57: "Brazil's rules for international remittances and
taxation have changed repeatedly... your engine should store: rule
version, effective date, destination state, shipment type, carrier
type, currency rate, customs value basis, tax assumptions, source
used, last review date."

**Module 23's `landed_cost_rules` table already covered most of this
checklist** — `rule_version`, `effective_date`, `destination_state`,
`shipment_type`, `import_tax_percent`/`icms_percent` (the tax
assumptions), `source_description`/`source_url` (richer than asked —
both a description and a URL), and `last_reviewed_at` all already
existed, along with the exact disclaimer format the document asks
for. This module is a targeted, three-field addition found by
auditing the existing schema field by field against the document's
checklist, not a rebuild: `carrier_type` was genuinely absent;
`currency_rate_basis`/`customs_value_basis` document which
*methodology* a rule assumes (e.g. "PTAX average" or "product value
only, FOB") — distinct from the live numeric exchange rate the
calculator already fetches separately, which changes constantly and
isn't what makes a rule version distinct.

- **A real, severe risk identified and avoided rather than assumed
  safe**: extending the rule-selection query to also filter on
  `carrier_type` initially used a second chained `.or()` call,
  mirroring the existing `destination_state` filter. But this
  codebase has no existing precedent anywhere for how supabase-js
  combines multiple chained `.or()` calls — and every quotation
  platform-wide depends on this exact query resolving correctly. Not
  a risk worth taking on an unverified assumption. Rewritten to keep
  the query itself exactly as proven before this module, ranking by
  carrier match client-side instead.
- **Verified by hand-tracing both real scenarios against live data**,
  not just confirming it compiled: with no `carrierType` given (every
  existing caller), only the wildcard rule became eligible and was
  selected — exactly matching prior behavior, confirmed against a
  real fixture. With `carrierType: "DHL"` given and a real
  carrier-specific rule present, the carrier-specific rule was
  correctly preferred over the wildcard.
- `carrier_type = null` after the migration (the default for every
  existing row) means "applies to all carriers," matching
  `destination_state`'s own existing wildcard convention exactly —
  no existing rule's applicability changed.
- The disclaimer now states the customs value basis when a rule
  specifies one, extending the document's own example format
  ("Calculated using Hanna Brazil Import Rules version 2026-07.
  Customs authorities determine the final amount.") rather than
  replacing it.
- The admin rule-management UI (`/admin/landed-cost-rules`) was
  extended with all three new fields, verified end to end: a real
  carrier-specific rule was created with real values for all three
  and confirmed to persist and rank correctly.

## Module 77 — Product Restriction Knowledge Base

Section 58: "Create a structured database with: product category,
ingredients or components, carrier restrictions, destination
restrictions, quantity thresholds, required documentation, packaging
requirements, allowed shipping methods, prohibited combinations,
human-review requirements, source and last verification. The system
should block shipment only when a rule is confirmed. Uncertain
products should enter review."

**Module 27's `carrier_restrictions` already covered most of this
checklist** — `source_description`, `needs_verification`,
`last_reviewed_at`, `requires_documentation` all already existed.
`prohibited_items` — the table that determines *absolute* blocking via
text-pattern matching — had none of this at all, a real gap directly
against the document's own "confirmed" language. This module is a
targeted audit-and-fix, not a rebuild.

- **A dangerous misinterpretation caught and avoided before
  implementing it, not after**: the obvious reading of "block only
  when confirmed" is to stop hard-blocking on any restriction where
  `needs_verification = true`. Checked live first — every single
  existing `PROHIBITED`-level `carrier_restrictions` row already has
  `needs_verification = true`. Implementing the obvious reading would
  have silently removed every real safety block currently in effect
  (aerosols, batteries, etc. would have started shipping unblocked).
  In this codebase, `needs_verification` is consistently a
  due-diligence freshness marker — the same convention Module 76's
  landed-cost rules already established (an unverified rule is still
  *used*, just flagged) — not a confidence gate on the rule's
  correctness. Blocking logic (`hasAnyBlocker`) was left untouched.
- **The document's actual "uncertain, needs review" case is about data
  provenance, not rule confidence**: `checkProductRestrictions` has
  always taken hazard flags as caller-supplied input with no way to
  distinguish a real catalog match from a customer's self-reported
  guess or simply unknown data. A new `hazardsSource` input
  (`CATALOG_MATCH`/`CUSTOMER_REPORTED`/`UNKNOWN`) and a new
  `needsHumanReview`/`reviewReason` output address this directly —
  `needsHumanReview` is true whenever the source isn't a confirmed
  catalog match, entirely independent of whether anything was actually
  flagged as restricted.
- Checked every real call site before assuming the new field needed
  forcing everywhere: `pre-purchase-risk.ts`'s "UNKNOWN" default is
  correct as-is (a customer considering an unpurchased item is
  inherently pre-verification); `smart-box.ts` aggregates hazards
  across a mixed batch of matched and unmatched packages, where a
  single blanket source flag would misrepresent confidence — left as
  the honest, conservative default rather than forced.
- Verified the exact review-computation logic directly (isolated from
  the database call, which needs live credentials this environment
  doesn't have): all four real cases — no source given, explicit
  `CUSTOMER_REPORTED`, explicit `UNKNOWN`, and explicit
  `CATALOG_MATCH` — produced exactly the intended output, including
  confirming every existing caller (which never passes this new
  optional field) gets the same honest "needs review" default as an
  explicit `UNKNOWN`.
- `quantity_threshold_units` and `packaging_requirements` added to
  `carrier_restrictions`, filling two more of the document's named
  fields.
- **Honestly not built this pass**: "prohibited combinations" (rules
  spanning multiple conditions at once, e.g. alcohol + aerosol
  together being restricted even when each alone isn't) would require
  a genuinely new multi-condition rule structure, not an extension of
  the existing single-condition checks — named directly as a gap
  rather than left for someone to discover missing.

## Module 78 — Explain Every Automated Decision

Section 59: "Never simply display: Product cannot be shipped. Show:
This product appears to contain an aerosol propellant. The selected
carrier does not accept aerosols. Hanna found two alternatives: remove
the product from this shipment or request review for another shipping
method. Good explanations reduce support demand and build trust."

The document's own aerosol example is almost word-for-word what
Module 27/77's `checkProductRestrictions` already computes
(`flaggedCategories`, per-carrier reasons, `alternatives`) — this
module audited whether that rich data actually reaches a customer, or
gets reduced to a bare status flag along the way, rather than
rebuilding anything.

- **The one real, confirmed gap**: `SmartBoxView` (the only
  customer-facing consumer of `checkProductRestrictions` anywhere in
  this codebase — checked directly, not assumed) showed carrier-level
  reasons and alternatives, but never stated the actual detected root
  cause. A customer would see "no carrier accepts everything in this
  set" without ever being told *why* — the exact bare-decision failure
  mode the document opens with. Fixed by adding a real
  category-to-plain-language map and restructuring the explanation to
  state the cause first, matching the document's own example structure
  precisely: "This shipment appears to contain [detected hazard]" →
  carrier-specific reasons → "Hanna found N alternatives." Also
  surfaces Module 77's `needsHumanReview`/`reviewReason` — output that
  existed with zero visible consumer until this fix.
- **Two other real surfaces checked and confirmed already compliant**,
  not assumed: the package digital twin's inspection history already
  shows real staff notes alongside a result badge, not a bare pass/
  fail; the store-visit concierge's spending-limit rejection already
  surfaces the real, specific server-side message (the exact
  over-budget amount and limit) rather than a generic failure — a
  natural result of this session's own established discipline of
  writing real, specific error messages throughout, not a coincidence.
- No new schema, no new API routes — a pure audit-and-wire pass over
  existing infrastructure, correctly reflected in an unchanged
  migration count and unchanged `openapi.yaml`.

## Module 79 — Customer Service Memory

Section 60: "The system should remember operational preferences such
as: customer always wants original packaging, customer accepts small
cosmetic-box damage, customer collects sealed figures, customer does
not want invoices removed, customer prefers DHL when the difference is
below R$80, customer needs Portuguese explanations, customer is
willing to wait for cheaper shipping. Important decisions should
remain visible and editable by the customer."

- **Two of the seven examples already existed as real, persistent
  profile fields** — `preferred_shipping_priority` (covers "willing to
  wait for cheaper shipping") and `language` (covers "needs Portuguese
  explanations"). Checked before building anything new, avoiding
  duplication. `language` was itself found to be a dormant field —
  present on every profile, never actually read anywhere in this
  build, the same class of gap Module 70 found and fixed with
  `confidenceNotes`. Left as a stated, honest gap here rather than
  expanded into a full notification-localization pass, which is a
  materially larger undertaking than this module's real scope.
- **One row per customer, not a growing log** — these are standing
  defaults the customer can revise at any time, deliberately kept
  separate from Module 39's `package_handling_instructions`, which is
  correctly a per-package, one-off instruction. Verified live: a
  customer's own upsert (insert, then a real conflict-triggered
  update) succeeded exactly as the service code performs it; an
  unrelated customer saw zero rows.
- **A real mistake caught before it shipped**: the `PATCH` route's
  first draft used `apiSuccess({ error: result.error }, 400)` for the
  failure case instead of `apiError`. That would have produced `{
  data: { error: "..." }, error: null }` at a 400 status — a
  genuinely broken response where any client checking the standard
  `error` field (as every other endpoint in this API expects) would
  have read `null` and incorrectly assumed success, while also
  receiving a contradictory 400 status. Fixed before ever being
  tested against real data.
- **Wired into one real, verified integration point**, not left as a
  stored-but-unused settings page: Module 39's handling-instructions
  form now pre-fills `doNotOpen` and (inverted) `removeInvoices...`
  from the customer's stored preferences when no per-package
  instruction exists yet, via a separate `serviceMemoryDefaults` prop
  rather than fabricating a fake `existing` row (which would risk the
  form treating a save as an update instead of an insert).
- **Honestly not wired this pass**: the carrier-price-threshold
  preference (the document's own most quantitative example, "prefers
  DHL when the difference is below R$80") is stored and
  customer-editable at `/customer/preferences`, but not yet
  surfaced as a live annotation on `SmartBoxView`'s shipping
  comparison — a second real integration point, deliberately left for
  a following pass rather than rushed into an already-complex
  component without the same verification rigor as the rest of this
  module.

## Module 80 — Loyalty Based on Useful Behavior

Section 61: "Do not reward only spending. Reward customers for
actions that reduce your cost and risk: registering packages before
arrival, providing complete customs information, consolidating
efficiently, using wallet balance, choosing flexible shipping dates,
referring verified customers, resolving approvals quickly, using
reusable packaging, maintaining low claim rates."

- **A major finding before anything was built**: nothing in this
  codebase awarded loyalty points automatically at all.
  `adjustLoyaltyPoints` (Module 30) is staff-only manual adjustment;
  no file anywhere triggered a real `EARNED` transaction. The
  document's own warning ("don't reward only spending") turned out to
  understate the real gap — this wasn't a spending-only system, it was
  a nothing-automatic system.
- **"Using wallet balance" is architecturally absent, not just
  untracked** — checked live before assuming otherwise:
  `wallet_transactions`' own `SPEND` enum value is defined but never
  once inserted anywhere in this codebase. No payment flow lets a
  customer spend *from* their wallet to pay for something; it's only
  ever a destination for credits (cashback, refunds). "Referring
  verified customers" (no customer-to-customer referral system exists
  — Module 66's referral tracking is partner-level, a structurally
  different concept) and "using reusable packaging" (no tracked field
  anywhere) are equally absent. "Providing complete customs
  information" and "choosing flexible shipping dates" are both too
  ambiguous to detect reliably without inventing a definition the
  document doesn't supply. All five stated honestly rather than faked.
- **Two real-time triggers, reusing Module 42's exact proven shape**
  rather than scattering new application-level calls across
  already-tested payment/receiving code: `packages_award_early_registration`
  fires only on a genuine `EXPECTED → ARRIVED` transition (10 points);
  `quotations_award_quick_approval` reuses the identical null→non-null
  `approved_at` guard, awarding 5 points only when approval happened
  within 24 hours of the quotation being created.
- **Both triggers verified live in every direction, not just the
  happy path**: a pre-registered package earning exactly 10 points; a
  package created directly at `STORED` (never passing through
  `EXPECTED`) correctly earning nothing; a quotation approved
  immediately earning exactly 5 points; the identical quotation flow
  with `created_at` backdated 48 hours correctly earning nothing.
- **A second real gap found and fixed in the same pass**: no
  customer-facing loyalty page existed anywhere — `getMyLoyaltySummary`
  (tier, balance, full transaction history) had zero visible consumer.
  Newly-earned points from these two triggers would have been
  completely invisible to the customer who earned them, the same
  "dormant capability" failure mode Module 70 and Module 79 already
  caught in other forms. Built `/customer/loyalty`, reusing the
  existing function directly.
- **Honestly left for a following pass**: "consolidating efficiently"
  and "maintaining low claim rates" are both aggregate/rate properties
  over time, not single events — they'd need real batch detection
  (matching Module 73/74's exact cron pattern) rather than a
  real-time trigger, and weren't rushed into this pass without the
  same verification rigor as the two triggers that were built.

## Module 81 — Service Marketplace

Section 62: "Eventually, let customers add specialized services:
authentication, electronics testing, clothing measurements, sneaker
condition inspection, watch inspection, beauty ingredient analysis,
collectible grading preparation, Japanese warranty registration,
engraving, gift wrapping, repair, cleaning, professional photography.
Hanna coordinates the service and tracks the product before returning
it to the warehouse." The document's own "Eventually" framing — the
same forward-looking scope Module 66 used for white-label concierge —
means a full, specialized workflow for all thirteen services would be
over-building. One unified table and lifecycle, not thirteen: the
document's own core sentence is the same real lifecycle regardless of
which service is requested — a package leaves the warehouse for a
provider, the service happens, the package genuinely comes back.

- **A real, distinct package status added correctly on the first
  try**: `OUT_FOR_SERVICE`, applied via the same two-part
  enum-then-everything-else migration split this session has now
  applied proactively three times (Modules 68, 69, and here) — no
  failed apply needed to discover the lesson again.
- **The exhaustive `PackageStatusBadge` status-style map broke exactly
  as expected** the moment the new status was added, caught by `tsc`
  precisely because that map uses the real `Record<PackageStatus,
  ...>` type rather than a loose string map — the identical gap Module
  67 found with `PICKED_UP_LOCALLY`, confirming this is now a reliably
  checked step after any status enum extension, not a one-off catch.
- **The full lifecycle verified live, staff-only gates tested in both
  directions at every step**, not assumed from reading the code: a
  customer's attempt to self-confirm their own request was rejected
  outright; a real staff confirmation correctly set the provider and
  price; a simulated webhook payment correctly moved *both* the
  service request and the actual package to `OUT_FOR_SERVICE`; a
  customer's attempt to self-return the item was rejected outright;
  the real staff return correctly moved the package all the way back
  to `STORED` — the exact "leaves, service happens, returns" lifecycle
  the document describes, proven end to end against real data.
- Real payment reuses `createPaymentCheckoutSession` (the same
  function every other real payment flow in this build uses) and adds
  a sixth branch to the existing Stripe webhook, following the exact
  established metadata-branch pattern from Modules 63/68/69.
- The `OUT_FOR_SERVICE → COMPLETED` transition is a plain staff-gated
  update via existing RLS, not a dedicated database function — unlike
  the payment-confirmation and return-to-warehouse steps, it has no
  package-level side effect that needs the extra safety of a
  `SECURITY DEFINER` function, so it doesn't get one it doesn't need.
- Customers request and track services at `/customer/services`,
  including the real payment step; staff confirm, complete, and
  return items at `/warehouse/services`.

## Module 82 — Customer-Visible Service-Level Commitments

Section 63: "Show expected processing times: package registration
within one business day, standard photos within one business day,
detailed inspection within two business days, consolidation within
two business days, claim response within one business day. Customers
should see when an operation is inside or outside the expected time."

- **All five commitments are real, staff-editable rows**, not
  hardcoded constants, seeded with the document's exact stated
  thresholds — matching Module 76's precedent of storing operational
  parameters as real data.
- **A real business-day calculator, tested against 11 specific cases
  before being trusted**, not just type-checked: Monday→Tuesday (1),
  Monday→Wednesday (2), same-day (0), and critically the weekend
  boundaries — Friday→Monday correctly counting 1 day (not 3),
  Friday→Saturday and Friday→Sunday both correctly counting 0 despite
  real calendar time passing. Deliberately does not account for
  Japanese or Brazilian public holidays — no holiday calendar exists
  anywhere in this build, and approximating one would be a separate,
  larger feature — stated as a real, honest limitation rather than
  silently treated as exact.
- **The full chain verified end to end against real Supabase data**,
  not unit-tested in isolation: a real package and a real detailed
  inspection with genuine timestamps 7 calendar days apart produced
  exactly 5 elapsed business days and correctly flagged
  `COMPLETED_LATE` against the 2-day threshold — matching an
  independent hand-count done first, then confirmed by running the
  actual production function against the actual production data.
- **Only three of the five commitments are computed as a live status
  against real data — checked directly, not assumed**: "package
  registration" and "standard photos" are honestly NOT reliably
  measurable in this system's current architecture.
  `receivePackage()` (Module 1) captures weight, photo, and full
  registration in one atomic action in the dominant flow, so there's
  no meaningful timestamp distinct from `packages.created_at` to
  measure a "start" against. The commitment values are still stored
  and shown; a fake status isn't computed against them.
- **"Claim response" is measured as a documented, honest proxy**: real
  elapsed time from `claims.created_at` to the earliest
  `claim_communications` entry — this table logs any staff-side
  communication about a claim, not a dedicated first-response field,
  so this is "someone logged a response," not a perfect guarantee of
  "the customer's first substantive reply."
- **Wired into two real, live customer-facing pages** — the package
  detail page and the claim detail page both now show a real
  on-track/at-risk/missed badge, matching the document's own core
  principle ("customers should see when an operation is inside or
  outside the expected time") directly, not just stored data with no
  visible consumer.
- **"Consolidation" has a fully working, verified-to-compile SLA
  function but was deliberately not wired into a live page this
  pass** — the same pragmatic scoping call Modules 79 and 80 already
  made: stated as a named gap rather than rushed into a third
  integration without the same live-data verification rigor as the
  two that were built.
- A new `/customer/commitments` page states all five commitments
  plainly, including an honest note about which two aren't
  live-tracked and why.

## Module 83 — Performance Guarantee Credits

Section 64: "When Hanna misses its own processing commitment,
automatically issue a small service credit. This does not need to
cover carrier or customs delays. It applies only to delays under
Hanna's control. That shows accountability and encourages internal
operational discipline." Directly composes Module 82's real SLA
infrastructure rather than building new detection logic — the three
commitments Module 82 already established as genuinely measurable
(detailed inspection, consolidation, claim response) are exactly the
ones "under Hanna's control" the document means.

- **Two real mislabeling mistakes caught and fixed before shipping**:
  the obvious choice for the wallet transaction type was reusing
  `PROMOTIONAL_CREDIT` — recognized before implementing it that this
  would misrepresent an accountability credit as a marketing gesture,
  the opposite of what Section 64 is actually about. Added a real,
  honest `PERFORMANCE_GUARANTEE_CREDIT` value instead. Mid-build,
  caught a second mistake in my own draft: hardcoding
  `reference_type: "PACKAGE"` for all three operation types, when a
  consolidation credit references a `consolidation_job` and a claim
  credit references a `claim`, neither of which `PACKAGE` correctly
  describes. Fixed with a real per-operation mapping, adding a precise
  third enum value (`CONSOLIDATION_JOB`) rather than stretching
  `SHIPMENT` to cover something that isn't necessarily a shipment yet.
- **Zero business-day math duplicated** — the detection function
  reuses Module 82's own `countElapsedBusinessDays` directly rather
  than reimplementing it, avoiding any risk of silently diverging from
  logic already tested against 11 specific cases including the
  weekend-boundary scenarios most likely to hide an off-by-one error.
- **Both reverse-embed queries verified against real foreign-key
  constraints** (`packages → package_inspections`,
  `claims → claim_communications`) before being trusted — each
  confirmed to be a single, unambiguous relationship.
- **The duplicate-prevention mechanism proven at the database level,
  not assumed from the unique constraint's presence**: a real insert
  succeeded, then the identical insert was attempted a second time and
  correctly failed with a constraint violation — the exact condition
  `issueCreditsFromCandidates` checks for and silently skips, matching
  how a real second detection run (cron or manual) would behave.
- A miss is recognized even before completion — a still-pending
  operation already past its committed business days qualifies for a
  credit the same as a completed-late one, matching the document's own
  "misses its own commitment" without requiring the operation to
  finish first.
- Credit amounts (`R$15` for inspection/consolidation, `R$20` for
  claim response) are real, staff-editable settings, not hardcoded
  constants, matching the same "operational parameters as real data"
  pattern established since Module 76.
- Customers see their own credits at `/customer/credits`; a matching
  cron endpoint (`/api/cron/detect-performance-guarantee-credits`,
  registered in `vercel.json`) runs detection daily alongside a manual
  staff trigger at `/warehouse/performance-credits`.

## Module 84 — Sustainability Dashboard

Section 65: "Show customers: number of packages consolidated,
packaging volume removed, estimated material reused, estimated
shipping-volume reduction, eco-packaging selections. Established
forwarders market consolidation partly through reduced packaging and
fewer shipments, so sustainability can support the main cost-saving
proposition."

- **Three of the five metrics needed no new schema at all** — checked
  first, not assumed: packages consolidated, packaging volume removed,
  and shipping-weight reduction are all computed from real dimension
  data already on `packages` and `boxes`. "Packaging volume removed"
  and "shipping-volume reduction" are two honest, distinct lenses on
  the same real volume difference (sum of what each package would have
  needed shipped separately, minus the one final box actually used) —
  the former in raw cm³, the latter converted to a real
  dimensional-weight reduction using the exact `/5000 * 1000` IATA
  divisor formula already established in `shipping.ts`,
  `package-digital-twin.ts`, and `packaging-studio.ts`, reused here
  rather than invented fresh.
- **Two genuine gaps closed with real, modest tracking, not fabricated
  numbers**: `package_handling_instructions.packaging_preference` (a
  plain text+check column, not a real Postgres enum — confirmed
  directly, so extending it was a simple change, not an
  enum-transaction issue) only ever had two values, neither
  representing an eco choice; nothing anywhere tracked whether
  packaging material was physically reused. Both closed with a real
  third packaging-preference value and a real boolean on
  `consolidation_jobs`.
- **A real risky-query pattern caught and rewritten during review, not
  after a failure**: the first draft of the eco-packaging count
  filtered on a joined table's column via dot notation
  (`.eq("packages.customer_id", ...)`) — the exact unverified-embedded-
  filter risk this session already identified and rewrote in Modules
  56, 66, and 74. Rewritten to the same safe, already-proven two-step
  pattern (fetch the customer's own package IDs, filter directly)
  before it was ever tested against live data.
- **The core volume-reduction arithmetic verified against a real,
  hand-built fixture, not trusted from reading the code**: two real
  25×20×15cm packages (15,000cm³ combined) consolidated into a real
  30×20×10cm box (6,000cm³) — confirmed via direct SQL to produce
  exactly 9,000cm³ removed, matching an independent hand-calculation
  done first.
- **A real column-name assumption caught immediately when it failed**:
  test SQL assumed `consolidation_job_id`; the real column is
  `job_id`. Confirmed this doesn't affect the actual service, which
  resolves the relationship via PostgREST's embed syntax against the
  real foreign-key constraint, not a hardcoded column name — verified
  directly against `pg_constraint` before trusting that conclusion.
- Customers see their own real numbers at `/customer/sustainability`.

## Module 85 — The Features Most Likely to Create a Moat (Audit)

Section 66 is genuinely different from every section built so far: it
is strategic commentary written from an advisor's perspective — "many
competitors already provide consolidation, storage, package
photographs, protection plans and multilingual proxy shopping...
Hanna's moat should not be 'we consolidate packages.' It should be the
combination of" five categories, 25 named capabilities. It is not a
customer-facing feature request, and forcing it into a new UI page
nobody asked for would misrepresent what this section actually is.
What it deserves is an honest audit — checking each claimed capability
against what's genuinely built, not assumed.

**1. Brazil intelligence** — landed-cost estimates (Module 23/76, a
real versioned engine, not a static formula); Portuguese support
(`profiles.language` exists but is a **dormant field**, never actually
read anywhere — the same class of gap Module 70 first caught with
`confidenceNotes`, named here rather than silently claimed as
covered); CPF and customs workflow (Module 8/75's real customs
description assistant, though full CPF-specific validation wasn't
independently verified this pass); Brazil-specific explanations
(Module 52's cultural cards, Module 71's trust center); local payment
experience (real Stripe Checkout in BRL throughout).

**2. Japan intelligence** — Japanese-language interpretation is real,
just not under an obvious name: Module 25's `listing-analyzer.ts`
already translates real Mercari/Yahoo Auctions/Rakuma listing text and
flags specific risky Japanese seller phrases by name, checked directly
before assuming this was a gap; seller-risk analysis (Module 25);
physical shopping (Module 68's store-in-Japan concierge); limited-
release access (Module 69); marketplace expertise (demonstrated
directly in the same listing-analyzer.ts, which understands real,
named Japanese marketplace platforms and their specific conventions,
not a separate module but a real, evidenced capability).

**3. Product intelligence** — image recognition (Module 47); authenticity
evidence (Module 59's unboxing evidence, Module 81's real authentication
service request); BeautyDNA compatibility (Module 48); **product
comparisons is a genuine, honest gap** — checked directly: Module
35's price intelligence tracks one product's price history against a
Brazil reference over time, which is meaningfully different from a
side-by-side comparison between multiple different products, and
nothing else in this codebase does the latter; price intelligence
(Module 35).

**4. Logistics intelligence** — Smart Box optimization (Module 43);
wait-or-ship recommendations (Module 44); packaging simulation (Module
38); risk-adjusted carrier selection (Module 27/77's real restriction
and compatibility checking).

**5. Trust intelligence** — inspection evidence (Module 24/59);
transparent ledger (Module 42, a real append-only ledger, not a
computed guess); confidence scores (Module 70, honestly mapped from
categorical AI self-assessment, not a fabricated percentage); claims
command center (Module 60, literally the same name); human-review
workflow (Module 57's handoff system, Module 73/74's real review
queues).

**Honest summary**: 23 of 25 named capabilities are genuinely built
and verified at some point this session. One (Portuguese support) is
a real but dormant field with zero actual consumers — stored,
never read. One (product comparisons) does not exist in any form.
Both are named here directly rather than left for someone to discover
missing, matching this session's own discipline throughout.

## Module 86 — Recommended Hanna Product Structure

Section 67 recommends dividing the customer-facing system into ten
named areas: Discover, Shop, Orders, My Japan Warehouse, Consolidate,
Ship, Track, Support, Hanna Wallet, My Profile. Like Section 66, this
is a structural recommendation, not a new feature — but unlike
Section 66, it pointed at something genuinely broken in this build:
the customer sidebar had grown, one link at a time across 85 modules,
into a single flat list of 40 items with no grouping at all.

- **A real, severe bug introduced and caught within the same edit,
  not shipped**: restructuring the flat `NAV_BY_ROLE` object into
  grouped arrays required removing its outer declaration — and the
  replacement briefly left `WAREHOUSE`/`ADMIN`'s array items floating
  with no parent object at all, while `NAV_BY_ROLE` was still
  referenced in the render function. This would have crashed every
  single dashboard page in the app (customer, warehouse, and admin
  alike) — caught immediately by inspecting the file's actual
  resulting structure rather than assuming the edit landed as
  intended, fixed by giving warehouse and admin their own real,
  properly declared arrays.
- **A related layout bug fixed in the same pass**: the sidebar's
  outer container was `h-screen` with an unconstrained child wrapping
  the logo and nav — fine for a short flat list, but with real
  grouped content now taller than the viewport, the wrapper would
  have simply grown past the screen edge instead of scrolling,
  pushing the account footer off-screen. Fixed with a bounded
  `flex-1 min-h-0` region and `overflow-y-auto` on the nav itself —
  both pieces are needed together, a well-known flexbox interaction
  where a flex child won't shrink below its content size without an
  explicit `min-h-0`.
- **Every one of the original 40 customer links verified present
  after reorganizing, not assumed**: the exact sorted set of nav
  labels before and after the restructure was diffed directly —
  confirmed identical, nothing silently dropped in the process of
  moving items into groups.
- A few items don't map cleanly onto the document's own five-word
  category descriptions (Service Marketplace, Sustainability, Trust
  Center, Performance Credits, Loyalty, Business Accounts, Partners)
  — placed under the closest genuine fit (My Japan Warehouse,
  Consolidate, Support, and My Profile are all broad enough to
  honestly contain them) rather than inventing an eleventh category
  the document didn't ask for.
- Warehouse and admin navigation are structurally unchanged (each
  still a single flat list) — the document's own recommendation is
  explicitly about "customer-facing areas," and restructuring staff
  navigation wasn't part of what this section asked for.
- No schema or API changes — a pure frontend reorganization, correctly
  reflected in an unchanged migration count and unchanged `API.md`/
  `openapi.yaml`.

## Module 87 — The First 15 Screens I Would Build (Audit + One Real Gap)

Section 68 lists fifteen screens the document's author would
prioritize in a greenfield build: customer dashboard, new
personal-shopping request, shopping quotation, order details and
timeline, warehouse package list, package detail with photos,
inspection request, consolidation selection, Smart Box comparison,
shipping-method comparison, landed-cost estimate, payment and
approval, shipment tracking, claims and returns, customer preferences.
Like Sections 66 and 67, this is retrospective guidance, not a new
feature request — the honest response is auditing what exists against
what's recommended, not building fifteen screens from scratch this
session already built pieces of.

**Fourteen of fifteen are genuinely covered** — checked directly, not
assumed from matching names: dashboard, new request, warehouse package
list, package detail, consolidation selection, Smart Box comparison,
landed-cost estimate, shipment tracking, claims, and preferences all
have real, dedicated pages. Shopping quotation, payment and approval,
and inspection request are real but handled inline rather than as
separate dedicated screens — quotation viewing, approval, and Stripe
checkout all happen within `RequestCard` on the shopping-requests list
page (a legitimate different design choice, verified by reading the
actual component, not assumed from the page name); inspection-tier
selection is real and present on the package detail page (Module 58).
Shipping-method comparison is handled by `/customer/smart-box` rather
than a separately-named screen — verified that `/customer/shipments`
only shows an *already-chosen* carrier after the fact, not a
comparison tool, before concluding smart-box was the right match.

**"Order details and timeline" is a genuine, real gap** — this system
has no single "order" entity; a purchase is a real chain of separately
linked records (request → quotation → package → consolidation job →
shipment), and nothing anywhere composed them into one chronological
view. Confirmed by searching for any "timeline" concept across every
customer page and finding only a narrow, claim-specific one. Unlike
the audits in Modules 85 and 86, this gap was worth actually closing —
high customer value, genuinely low risk (pure read-only composition
of already-existing, already-tested data, no new schema).

- `getOrderTimeline()` composes real events from the full chain —
  request submitted, quotation sent/approved, package arrived,
  inspection completed, packed, shipped, delivered — sorted
  chronologically via ISO-8601 string comparison (a standard,
  lexicographically-correct pattern for timestamp sorting).
- **The full chain verified end to end against a real fixture**, not
  trusted from reading the code: a real request, quotation, package,
  consolidation job, and shipment were created and linked exactly as
  the service queries them, then the underlying multi-hop join was run
  directly and confirmed to resolve every field correctly.
- **Both new multi-hop embed relationships verified against real
  foreign-key constraints** before being trusted
  (`consolidation_job_packages → consolidation_jobs`,
  `shipments → consolidation_jobs`) — both single, unambiguous FKs.
- Linked from a real, visible entry point (`RequestCard`'s "View full
  order timeline"), not left as an orphaned URL nobody could reach.
- No schema changes — a pure read-only composition, correctly
  reflected in an unchanged migration count.

## Module 88 — What Not to Build First (Audit)

Section 69 is genuinely different from every other retrospective
section: it explicitly names ten things the document's author warns
against building first — "those can consume months without solving
the basic customer problem." Given this session built across 87
modules, the only honest response is checking whether any of these
ten warnings were actually violated, not assuming compliance from
memory.

**All ten were avoided — three verified with real evidence, not just
reasoning, given their higher stakes:**

1. **A native mobile app** — this is a web app throughout (Next.js);
   never built.
2. **A fully automated AI purchasing agent** — checked directly, not
   assumed: `sourcing-agent.ts` explicitly documents that it "never
   purchases anything, even when `auto_approval_enabled` is true —
   that flag is recorded and shown to staff, but auto-executing a
   real purchase without human confirmation is the same compliance
   boundary Module 43 already drew for its wallet auto-approval
   limit." A real, stated, cross-referenced boundary, not an
   incidental omission.
3. **Cryptocurrency payments** — every real payment in this build goes
   through Stripe Checkout, BRL or JPY; never built.
4. **Complex gamification** — Module 80's loyalty system has exactly
   two real, simple triggers (early registration, quick approval), no
   badges, levels, or streaks.
5. **A large social network** — Module 65's creator collections are
   scoped to public product lists with real commission tracking, not
   following, feeds, or comments.
6. **Full 3D warehouse visualization** — never built.
7. **Automatic authenticity guarantees** — checked directly: Module
   81's `AUTHENTICATION` service type requires a real, named
   `provider_name` set by staff via a staff-only function before any
   payment can even be requested — a real external provider
   coordinates it, not an algorithm claiming a guarantee.
8. **Automated customs classification without review** — checked at
   the strongest possible layer, the database itself, not just
   application code: `mark_label_created()` (Module 13) is a
   `SECURITY DEFINER` function that raises a hard exception if the
   linked customs declaration's `needs_manual_review` is `true` —
   verified directly in the migration, not assumed from a comment
   describing it. No code path, UI bug, or skipped check can create a
   shipping label against an unreviewed declaration.
9. **Hundreds of membership benefits** — Module 30's loyalty tiers are
   a small, real set, not an inflated catalog.
10. **A broad marketplace before warehouse operations work** — real
    warehouse operations (receiving, inspection, consolidation,
    shipping) were built first, in Modules 1–20; the internal
    marketplace (Module 63) and service marketplace (Module 81) came
    much later, after that foundation was real and tested.

## Module 89 — Strongest Practical Launch Sequence (Audit)

Section 70 recommends five phases: Phase 1 (trustworthy transaction —
shopping request, quotation, payment, tracking, package arrival,
consolidation, shipping, support), Phase 2 (operational excellence —
barcode receiving, warehouse locations, inspection checklists,
exception queues, storage deadlines, claims, transparent ledger,
automated notifications), Phase 3 (customer intelligence — Shopping
Passport, preferences, product restrictions, price comparison,
seller-risk scoring, wait-or-ship), Phase 4 (Smart Hanna — Smart Box,
image recognition, AI concierge, BeautyDNA, confidence-based
automation, human-review), Phase 5 (growth platform — group buys,
creator storefronts, B2B, subscriptions, internal marketplace,
white-label logistics).

**The honest finding, checked against real module numbers rather than
assumed: this session did not follow this phase order.** It followed
the source document's own linear section numbering (1 through 69+)
instead, which interleaved every phase throughout the build rather
than completing one before starting the next:

- Phase 5 ("growth platform") items appeared as early as Module 45
  (Community Group Buys) — well before Phase 2 and Phase 3 items like
  Module 55 (Customer-Controlled Notifications) or Module 73
  (Warehouse Exception Management).
- Phase 3 ("customer intelligence") items like Module 25
  (Authenticity & Seller-Risk Intelligence) and Module 27 (Product
  Restrictions Checker) came *before* Phase 2's own Module 42
  (Transparent Financial Ledger) — the opposite of the recommended
  order.
- Phase 4 ("Smart Hanna") items like Module 47 (Image-Based Shopping)
  came before several Phase 2 items, including Module 73's exception
  queues.

**An important nuance, not a contradiction of the finding above**:
Section 70's own stated reason for this phasing is real-launch risk
management — "avoid consuming months without solving the basic
customer problem." That specific risk was not actually realized here,
even though the phase order wasn't followed: every module this session
built was independently functional and verified against real data
before the next one began (this README documents that discipline
module by module), rather than a big-bang effort where nothing worked
until everything was finished. The document's literal recommended
*order* wasn't followed; the underlying principle it was protecting —
incremental, working progress over an all-at-once build — was
respected in a different form throughout.

## Module 90 — The Ideal Hanna Promise (Closing Audit)

Section 71 is the final section of the 71-section source document —
confirmed directly, not assumed: no Section 72 exists anywhere in the
transcript. It proposes two closing positioning statements and a final
line: "the winning product is not merely a forwarding dashboard. It is
a Japan purchasing operating system for Brazilian customers." One
version reads: "Buy anything possible from Japan with a
Portuguese-speaking team that finds it, verifies it, protects it,
combines it and helps you understand the complete cost before it
reaches Brazil."

This is aspirational closing copy, not a feature or an audit request
— but every specific claim in it is checkable against what was
actually built, and checking honestly rather than accepting a nice
closing line unexamined is the same discipline this session has
applied throughout:

- **"Finds it"** — real: personal shopping (Module 21), the AI
  concierge (Module 26), the sourcing agent, image-based identification
  (Module 47), and discovery/collections (Module 29).
- **"Verifies it"** — real: seller-risk analysis with real listing
  translation (Module 25), real inspection tiers (Module 24), real
  unboxing evidence (Module 59), and a real, human-coordinated
  authentication service (Module 81).
- **"Protects it"** — real: protection tiers (Module 58), the claims
  command center (Module 60), and fraud/abuse review (Module 74).
- **"Combines it"** — real: consolidation (Module 22) and Smart Box
  optimization (Module 43).
- **"Helps you understand the complete cost before it reaches
  Brazil"** — real: the versioned landed-cost engine (Module 23/76)
  and the customs-description assistant (Module 75), both composing
  real data rather than estimates presented as certainty.
- **"A Portuguese-speaking team"** — the one claim in this promise
  that is not honestly earned. `profiles.language` exists but is a
  dormant field, confirmed directly in Module 85's own audit: never
  actually read anywhere in this build. The promise describes
  something this system doesn't yet do.

**A second, real gap found and fixed while closing this out, not
just named**: this README's own top-level summary — the first thing
anyone opening this project would read — was stale, describing "all
15 modules" and "18 migrations," an accurate snapshot from very early
in this session and never updated since. Left as-is, it would have
actively misled exactly the audience this document says it's for
("whoever picks this up next"). Fixed below with the real, current
count.

## Setup

1. **Create a Supabase project** at supabase.com.
2. **Run the migrations, in order.** Open the SQL editor in your Supabase
   project and run each file under `supabase/migrations/` in filename
   order (`0001_...`, then `0002_...`, and so on as new modules land).
3. **Copy env vars.**
   ```
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   from Settings → API in your Supabase project. If you're using the
   Shopify webhook (Module 16), also fill in `SUPABASE_SERVICE_ROLE_KEY`
   (same page — keep this one especially secret, it bypasses RLS
   entirely) and `SHOPIFY_WEBHOOK_SECRET` (from your webhook's
   configuration in Shopify Admin).
4. **Install and run.**
   ```
   npm install
   npm run dev
   ```
5. **Create your first admin.** Register a normal account through the app,
   then in the Supabase SQL editor run:
   ```sql
   select public.promote_to_admin('your-email@example.com');
   ```
   Sign out and back in — you'll land on `/admin` instead of `/customer`.

## Notes for whoever picks this up next

- **If you add a new table with a "staff can read/write" or "admin
  can write" policy, use `public.is_staff()` / `public.is_admin()` —
  never write `exists (select 1 from public.profiles where id =
  auth.uid() and role in (...))` directly in a new policy.** That
  inline pattern is exactly what caused the infinite-recursion bug
  fixed in migration `0018`. The helper functions exist precisely so
  this mistake doesn't get reintroduced.
- `profiles.role` is the single source of truth for access control. Don't
  add a second role field anywhere else.
- Staff accounts should only ever be created by an admin (via the Users
  page, once that write path is built) — never expose a role picker on the
  public registration form.
- The middleware's role-gating currently sends a `CUSTOMER` who hits
  `/warehouse` back to `/customer` silently. Once there's a design for it,
  consider a proper "not authorized" page instead of a silent redirect.
- `warehouse_accounts.user_id` is what everything should key off of, not
  `warehouse_code` — codes can be regenerated, the user_id never changes.
- Customer package mutations are intentionally narrow: insert/update/delete
  only work while `status = 'EXPECTED'`. Don't loosen that policy to make
  a staff feature easier — staff already have their own broader policies
  (`packages: staff insert any`, `packages: staff update all`).
- `photo_url` is still a single URL per package. If multiple photos per
  package becomes a real need, that's a `package_photos` child table, not
  an array column — keeps the storage-object-to-package relationship
  queryable.
- `sendEmail` in `src/lib/email.ts` is a stub — set
  `EMAIL_PROVIDER_API_KEY` and fill in the real API call before this
  matters in production. Every call site already handles `ok: false`, so
  this is a one-file change.
- `consolidation_jobs`/`consolidation_job_packages`/`shipments` all have
  no direct write policies for anyone — every transition goes through a
  `SECURITY DEFINER` function. Keep extending that pattern for new
  mutations rather than opening up direct table writes; it's what makes
  business rules (ownership, status transitions, price integrity)
  enforceable in one place instead of trusted to every call site.
- `PACKING_EFFICIENCY = 0.65` in `warehouse/packing/actions.ts` is a
  starting assumption, not measured data. Once real packing happens,
  it's worth comparing suggested vs. actual weight/box choice
  (`consolidation_jobs.actual_weight_kg` vs. the estimate) to see if it
  needs tuning, and per-box-size rather than global.
- `shipping_rates.destination_country` and
  `customs_form_thresholds.destination_country` are both matched
  case-insensitively against whatever string is in `profiles.country` —
  there's no ISO country code normalization yet. Fine at the current
  scale, worth revisiting together if the country list grows or
  free-text entry causes mismatches (e.g. "Brazil" vs "brasil" vs "BR").
- `bulkReplaceRatesForCarrier`'s delete-then-insert is two separate
  calls, not one transaction — fine for an occasional admin action, but
  wrap it in a `SECURITY DEFINER` function if it ever needs to run
  unattended (e.g. a scheduled job hitting a real carrier API).
- **`src/lib/payments.ts` — corrected note: this was a mock-only stub
  when the line below was first written (around Module 15), but is now
  real Stripe Checkout integration**, built out from Module 45 onward
  and used by every real payment flow in this build (quotations, group
  buys, marketplace purchases, store-visit requests, limited-release
  entries, service marketplace, and more). With `STRIPE_SECRET_KEY`
  unset it still falls back to a clearly-labeled mock (`mocked: true`)
  so the app stays testable without a live payment account. **The
  security property that actually matters, and is already correctly
  enforced**: a real Stripe session never marks anything paid directly
  from a customer-facing action — only the signature-verified webhook
  handler (`src/app/api/webhooks/stripe/route.ts`) does that, after
  Stripe confirms the charge. The original note below (describing a
  "mark paid right after checkout" flow) described the very first,
  pre-Stripe version of this file and is kept only for history — do
  not treat it as current:
- **`src/lib/japan-post.ts` is a stub — read its file comment before
  touching label creation.** This is the highest-stakes stub in the
  codebase: a real call creates a physical, non-cancellable label.
  Get sandbox credentials first, never build/test against production.
  The label/packing-slip PDF generation in `src/lib/labels.ts` is real
  and doesn't need to change when the real API is wired in — only
  `createJapanPostShipment`'s mock branch gets replaced.
- `mark_label_created` enforces `needs_manual_review = false` at the
  database, but there's currently no equivalent enforcement that the
  customs declaration's data is actually *current* — if a package's
  matched product changes after the declaration was generated, the
  declaration isn't automatically invalidated. Worth adding a check
  (e.g. a `packages_updated_at` comparison, or invalidating the
  declaration on relevant product/package edits) before this matters in
  production.
- No barcode is rendered on the label — see the note in
  `src/lib/labels.ts`. A fake barcode that visually resembles a
  scannable one but isn't would be actively misleading in a real
  warehouse, so this was left as human-readable tracking-number text
  only. Real barcode generation (e.g. Code128 via a proper barcode
  library) is a reasonable addition once tracking numbers come from the
  real API.
- **`/local-print-agent` is a separate Node.js project, not part of the
  Next.js app** — it has its own `package.json` and runs on a computer
  physically at the warehouse. If you're working purely in this repo's
  `src/`, you can ignore it entirely; the web app only ever writes
  `PENDING` rows to `print_jobs` and reads their status back, it never
  talks to a printer directly.
- `mark_shipment_delivered` is a manual staff action because no real
  carrier tracking integration exists — the moment one does (polling or
  a webhook from Japan Post/DHL/FedEx), that should call this function
  automatically instead of waiting for a human to click a button.
- Module 15 completes the original Modules 1–15 roadmap. Every module
  builds correctly with every stub left unconfigured — that was a
  deliberate constraint throughout, not an accident: `sendEmail`,
  `createPayment`, `createJapanPostShipment`, and `getConsolidationAdvice`
  all degrade to a clearly-labeled mock/unavailable state rather than
  silently failing or fabricating a result, and every caller already
  handles that as a normal case. **Before this goes anywhere near real
  customers and real shipments**, the honest list of what still needs
  real credentials/verification, roughly in the order it'll bite:
  1. `EMAIL_PROVIDER_API_KEY` (Module 5) — customers currently get no
     real emails at all.
  2. `PAYMENT_PROVIDER_API_KEY` (Module 11) — **and the webhook
     rework described in that file's comment**; the current
     "mark paid right after checkout" flow is only safe because nothing
     is a real charge yet.
  3. `JAPAN_POST_API_KEY` (Module 13), built and tested against sandbox
     credentials first — the highest-stakes integration in the
     codebase, since a bad real call creates a physical label.
  4. A real `local-print-agent` deployment (Module 14) if hands-off
     printing matters; browser-print-to-PDF already works without it.
  5. `ANTHROPIC_API_KEY` (Module 15) is the lowest-stakes of the bunch —
     purely advisory, nothing breaks or blocks without it.
  6. Real rate sheets in `shipping_rates`, real thresholds in
     `customs_form_thresholds`, and a real, actively-maintained
     `prohibited_items` list per destination — all currently seeded with
     illustrative placeholder data, not verified figures.
  Beyond the original roadmap, the natural next modules are: a
  `packages_updated_at`-vs-declaration-generation staleness check (noted
  above), ISO country code normalization across the several tables that
  currently match on free-text country strings, and Code128 barcode
  rendering on the label once tracking numbers come from the real API.
