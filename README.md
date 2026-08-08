# Hanna Japan Fulfillment OS

Built with Next.js 15 (App Router) + Supabase (Auth + Postgres + RLS).
Modules are additive — each one ships its own SQL migration file under
`supabase/migrations/`, run in order.

**Status: all 15 modules of the original roadmap are built, and the
full schema (18 migrations — see below) has been run against a real
Supabase project and exercised end-to-end**, not just type-checked.
Customer signup through package receiving, consolidation, packing,
shipping checkout, customs, label creation, printing, notifications,
and a small rules+AI automation layer — a full package-forwarding
platform. A handful of external integrations (email, payments, Japan
Post, AI advisor) are honest stubs where no credentials were available
to build against; see "Notes for whoever picks this up next" at the
bottom for exactly what's real vs. mocked and in what order to wire up
the real thing.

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
- **`src/lib/payments.ts` is a stub — read its file comment before
  touching checkout.** The current flow calls `mark_shipment_paid`
  directly from a customer-facing server action right after the mock
  "payment" resolves. That is only safe because nothing here is a real
  financial transaction. The moment a real payment provider (Stripe or
  otherwise) is wired in, `mark_shipment_paid` must be called from a
  server-side webhook handler that verifies the provider's signature —
  never from an action the customer's own request triggers directly, or
  someone could mark their shipment paid without actually paying.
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
