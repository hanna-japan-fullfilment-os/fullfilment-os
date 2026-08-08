# Hanna Japan Fulfillment OS — Public API

Base URL: `https://your-domain.example/api/v1`

A machine-readable version of everything below is in
[`openapi.yaml`](./openapi.yaml) (OpenAPI 3.0) — hand-written to match
the real routes, not generated from an aspirational spec written before
the code. Load it into Swagger UI, Postman, or an OpenAPI codegen tool
for a client SDK.

Every response is JSON, shaped identically whether it succeeds or fails:

```json
{ "data": { ... }, "error": null }
{ "data": null, "error": { "message": "...", "code": "..." } }
```

## Authentication

Two ways to authenticate, for two different kinds of caller.

### 1. Bearer token — for your own users

Use this for the web dashboard, iOS app, Android app, and warehouse
tools — anywhere a real Hanna Japan customer or staff member is signed
in.

```
Authorization: Bearer <supabase-access-token>
```

The token is a real Supabase Auth JWT — the same one you get from
`supabase.auth.signInWithPassword()` (or any other Supabase Auth
method) on any client. There's no separate "API login" — signing in to
Supabase Auth *is* how you get a token for this API.

Row-level security applies exactly as it does everywhere else in this
codebase: a customer's token only ever sees their own data, staff
tokens see what staff can see, and so on. This API doesn't add a
second authorization system — it's the same one, reached over HTTP
instead of through a Next.js Server Action.

### 2. API key — for partner integrations

Use this if you're a marketplace, another store, or any third party
integrating with Hanna Japan on behalf of *your* customers, without
them having a Hanna Japan login session in your app.

```
X-API-Key: hjp_live_...
```

Get a key from an admin at `/admin/api-keys`. Keys are scoped
(`packages:read`, `packages:write` today) and shown in full exactly
once, at creation — losing one means revoking it and issuing a new one.

API key requests act on behalf of a customer identified by email. If no
Hanna Japan account exists yet for that email, one is created
automatically (see "Account provisioning" below) — you don't need to
ask your shared customer to sign up first.

## Endpoints

### You (the authenticated user)

**`GET /api/v1/me`** — Bearer token only. The call any client that
isn't the original web app should make right after signing in — every
other endpoint assumes the caller already knows their own user ID,
role, and (for customers) warehouse code, and this is where that comes
from.
```json
{
  "data": {
    "profile": { "id": "...", "full_name": "...", "role": "CUSTOMER", "..." : "..." },
    "warehouseAccount": { "warehouse_code": "HJ-000123", "status": "ACTIVE" },
    "warehouseAddressLines": ["Jane Doe (HJ-000123)", "Hanna Japan Warehouse", "..."]
  },
  "error": null
}
```
`warehouseAccount`/`warehouseAddressLines` are `null` for staff/admin
accounts, which don't have a warehouse account to ship to.

**`PATCH /api/v1/me`** — Bearer token only. Updates the caller's own
profile. Does not accept `role` — see `PATCH /api/v1/admin/users/:id`
for role changes, which are admin-only.
```json
{ "fullName": "Jane Doe", "addressLine1": "...", "city": "...", "country": "Brazil", "cpf": "123.456.789-00" }
```

### Packages

**`GET /api/v1/packages`** — Bearer token only. Lists the authenticated
customer's own packages.

**`POST /api/v1/packages`** — Either auth method.

With a Bearer token (customer registering their own tracking number):
```json
{ "trackingNumber": "1234-5678", "merchant": "Mercari", "description": "Figure", "expectedArrivalDate": "2026-09-01" }
```

With an API key (registering a package for one of your customers):
```json
{ "customerEmail": "customer@example.com", "customerFullName": "Jane Doe", "trackingNumber": "1234-5678", "merchant": "Your Store Name" }
```

**`GET /api/v1/packages/:id`** — Bearer token only.

**`DELETE /api/v1/packages/:id`** — Bearer token only. Only works while
the package is still `EXPECTED`.

**`POST /api/v1/packages/:id/photo`** — Bearer token, staff
(`WAREHOUSE`/`ADMIN`) only. `multipart/form-data` with a `file` field.
For warehouse tools photographing an arrival.

### Consolidation

**`GET /api/v1/consolidations`** — Bearer token only.

**`POST /api/v1/consolidations`** — Bearer token only.
```json
{ "packageIds": ["uuid1", "uuid2"] }
```
At least 2 package IDs, all `STORED` and owned by the caller (enforced
in Postgres, not just this endpoint).

**`POST /api/v1/consolidations/:id/cancel`** — Bearer token only. Only
works while the job is still `REQUESTED`.

### Shipping

**`GET /api/v1/shipping/rates?country=Brazil&weight=3200`** — Bearer
token only. `weight` is in grams. Returns matching carrier tiers,
cheapest first.

### Shipments

**`GET /api/v1/shipments`** — Bearer token only.

**`POST /api/v1/shipments`** — Bearer token only.
```json
{ "jobId": "uuid", "carrier": "JAPAN_POST_EMS", "customsPurpose": "SALE_OF_GOODS" }
```
`carrier` must be one returned by `GET /api/v1/shipping/rates` for the
job's actual weight and the customer's country. Price is looked up
fresh from the rate table inside the database function this calls —
never trusted from the request body.

**`POST /api/v1/shipments/:id/pay`** — Bearer token only. No real
payment provider is configured yet (see `src/lib/payments.ts`) — this
succeeds with a simulated payment and `"mocked": true` in the response.

**`POST /api/v1/shipments/:id/customs-declaration`** — Bearer token,
staff only. Generates (or regenerates) the customs declaration.

**`GET /api/v1/shipments/:id/customs-declaration`** — Bearer token,
staff only. Fetches the current declaration.

**`POST /api/v1/shipments/:id/label`** — Bearer token, staff only. The
highest-stakes endpoint in this API — creates the shipping label.
Requires the shipment to be `PAID`, the customer to have a complete
address, and a customs declaration with `needsManualReview: false`.

**`GET /api/v1/shipments/:id/label`** — Bearer token, staff only.
Returns short-lived signed URLs for the label and packing slip PDFs.

**`POST /api/v1/shipments/:id/ship`** — Bearer token, staff only.
`LABEL_CREATED` → `SHIPPED`, sends a notification email.

**`POST /api/v1/shipments/:id/deliver`** — Bearer token, staff only.
`SHIPPED` → `DELIVERED`, sends a notification email. Manual — no real
carrier tracking integration exists yet to automate this.

### Staff / warehouse tools

Everything below requires a Bearer token belonging to a `WAREHOUSE` or
`ADMIN` user — this is the surface a warehouse tablet/scanner app or an
internal ops tool would call.

**`GET /api/v1/staff/customers?q=maria`** — search by name, email, or
warehouse code.

**`POST /api/v1/staff/packages`** — register a package directly for a
known customer, any status (unlike the customer-facing endpoint, which
always starts at `EXPECTED`).
```json
{ "customerId": "uuid", "merchant": "Mercari", "status": "ARRIVED", "weightG": 450 }
```

**`PATCH /api/v1/staff/packages/:id`** — update a package's details,
including the Module 17 warehouse-operations fields (shelf location,
opened/repacked flags, storage fee).

**`GET /api/v1/staff/receiving?trackingNumber=...`** — the Module 15
"quick match" lookup: finds which customer, if any, pre-registered this
tracking number.

**`POST /api/v1/staff/receiving`** — confirms a package's arrival,
either promoting a pre-registered `EXPECTED` package (pass
`existingPackageId` from the lookup above) or registering a new one
directly at `ARRIVED`. Sends the "package arrived" email either way.

**`GET /api/v1/staff/packing-queue`** — consolidation jobs currently
`REQUESTED` or `PACKING`, oldest first.

**`GET /api/v1/staff/consolidations/:id/box-suggestion`** — the Module
9 packing algorithm's box recommendation for a job, advisory only.

**`POST /api/v1/staff/consolidations/:id/start-packing`** —
`REQUESTED` → `PACKING`.

**`POST /api/v1/staff/consolidations/:id/confirm-packing`** —
`PACKING` → `PACKED`.
```json
{ "boxId": "uuid", "actualWeightKg": 1.2 }
```

### Products

Staff (`WAREHOUSE`/`ADMIN`) can read and create; only `ADMIN` can
delete — same posture as the web app's product catalog.

**`GET /api/v1/products?q=pokemon`** — without `q`, returns the first
100 products; with it, fuzzy-matches by name.

**`POST /api/v1/products`** — add a new catalog entry.

**`GET/PATCH /api/v1/products/:id`**

**`DELETE /api/v1/products/:id`** — `ADMIN` only (RLS-enforced).

### Admin catalogs

Everything below requires a Bearer token. Reads work for any staff
token; writes are `ADMIN`-only, enforced by RLS at the database — a
`WAREHOUSE` token gets a real rejection, not just a UI restriction.

**`GET/POST /api/v1/admin/boxes`**, **`PATCH/DELETE /api/v1/admin/boxes/:id`**
— the box catalog Module 9's packing algorithm reads from. `PATCH` with
just `{ "active": false }` toggles without a full update.

**`GET/POST /api/v1/admin/shipping-rates`**,
**`PATCH/DELETE /api/v1/admin/shipping-rates/:id`** — the rate tiers
`GET /api/v1/shipping/rates` reads from.

**`POST /api/v1/admin/shipping-rates/bulk-replace`** — replaces every
existing tier for one carrier in one call.
```json
{ "carrier": "JAPAN_POST_EMS", "csv": "Brazil,0,500,3200,5,8\nBrazil,501,1000,4600,5,8" }
```
CSV columns: `destination_country,weight_min_g,weight_max_g,price_jpy,estimated_days_min,estimated_days_max`.
Not wrapped in a single transaction — see the README for why that's an
accepted tradeoff here.

**`GET/POST /api/v1/admin/customs-thresholds`**,
**`PATCH/DELETE /api/v1/admin/customs-thresholds/:id`** — the CN22/CN23
declared-value cutoff per destination.

**`GET/POST /api/v1/admin/prohibited-items`**,
**`PATCH/DELETE /api/v1/admin/prohibited-items/:id`** — the
per-destination compliance rules checked during customs declaration
generation.

### Users

**`GET /api/v1/admin/users`** — Bearer token, any staff. Lists every
account on the platform.

**`PATCH /api/v1/admin/users/:id`** — Bearer token, `ADMIN` only.
```json
{ "role": "WAREHOUSE" }
```
Enforced twice, independently: RLS rejects the request outright if the
caller isn't an `ADMIN`, and the `prevent_role_self_escalation` trigger
(Module 13) separately reverts any role change made by a non-admin —
verified live against a real project: an admin changing someone else's
role works, and a non-admin attempting to set their own role to `ADMIN`
via the identical code path gets silently reverted, not just blocked
with an error.

### Print jobs

**`GET/POST /api/v1/shipments/:id/print-jobs`** — Bearer token, staff
only. Enqueues a print job for the label or packing slip. Nothing in
this API (or the web app) can reach a physical printer on a warehouse
LAN directly — see `/local-print-agent` for the standalone script that
actually turns a queued job into a printout.

### Analytics

**`GET /api/v1/admin/analytics`** — Bearer token, staff. Customer/staff
counts, package and shipment breakdowns by status, and revenue totals —
real aggregate queries against the live data, the same ones
`/admin/analytics` renders. This replaced a page that had been a
permanently-empty placeholder since Module 1.

## Rate limiting

Every request is rate-limited per minute, counted from
`api_request_logs`:
- **API keys**: `rate_limit_per_minute` on the key (default 60,
  configurable per key).
- **Bearer tokens** (your own web/iOS/Android/warehouse clients): a
  fixed 300 requests/minute per user, meant to catch a runaway client
  or compromised account, not to meter legitimate usage.

Exceeding either returns `429` with
`{ "error": { "code": "rate_limit_exceeded" } }`.

## Webhooks (partner API keys)

If a partner's API key has a webhook URL configured (set at creation in
`/admin/api-keys`), they receive a `POST` to that URL whenever a
shipment containing at least one package their key created gets a
tracking number:

```json
{
  "event": "shipment.tracking_issued",
  "shipmentId": "uuid",
  "trackingNumber": "EM123456789JP",
  "carrier": "JAPAN_POST_EMS"
}
```

Signed with `X-Hanna-Signature: <hex HMAC-SHA256 of the raw body>`,
using a secret shown once at key creation alongside the API key itself.
Verify it the same way Stripe/GitHub webhook signatures are typically
verified: recompute the HMAC over the raw request body with your
secret, compare in constant time.

**Honest caveat**: this makes a real outbound HTTP call with real
payload/signature logic — it is not a stub — but it could not be
tested against an actual partner endpoint in the environment this was
built in (no real partner webhook receiver existed to test against).
Test with something like [webhook.site](https://webhook.site) before
relying on it for a real integration. A failed delivery never blocks or
fails the underlying shipment/label operation — same fire-and-forget
posture as the customer notification emails.

## CORS

Every `/api/v1/` route sends CORS headers reflecting the request's
origin — this is specifically what makes the API reachable from a
browser-based frontend hosted on a different domain (a native iOS/
Android app or a server-to-server partner integration never needs
this; CORS is a browser-only mechanism). Origin is not the security
boundary here — the Bearer token / API key is — so any origin is
currently allowed to *attempt* a request; it still needs a valid
token to do anything. Tighten this in `src/middleware.ts` if you want
to restrict it to specific known frontends.

## Shopify integration (outbound)

Requires `SHOPIFY_SHOP_DOMAIN` and `SHOPIFY_ADMIN_API_ACCESS_TOKEN` —
without them, product search and tracking push both degrade to a clear
"not configured" error rather than crashing.

- **Product linking**: `/warehouse/products/:id` in the web app lets
  staff search the connected Shopify store's catalog and link a variant
  to an internal product — pulls HS code, weight, and dimensions into
  any future order for that variant automatically (Module 16).
- **Tracking push**: when a shipment gets a tracking number, every
  distinct Shopify order among its packages gets that tracking number
  pushed via Shopify's fulfillment-order flow, with `notify_customer:
  true` so Shopify sends its own shipping notification too.

**Honest caveat, same as partner webhooks**: this is a real
implementation matching Shopify's documented Admin API (2024-10), not a
stub — verified for correct fallback behavior when unconfigured, but
not tested against an actual Shopify store, since none was available in
the environment this was built in.

## Account provisioning (API key callers)

When an API key request references a customer email with no existing
Hanna Japan account, one is created automatically via Supabase's admin
invite API — a real account with a warehouse code that exists
immediately, and an email sent to the customer to set their own
password. See `src/lib/customer-provisioning.ts` for the full
mechanism (also used by the Shopify order webhook).

## What's covered today, and what isn't yet

This is the real, honest state as of this writing — not a target.

**Live and sharing implementation with the web dashboard**: packages,
consolidation, shipping rates, the full shipment lifecycle, the core
staff/warehouse workflow, the product catalog, every admin catalog,
user/role management, print job enqueueing, and analytics. Every one of
these routes calls a function in `src/lib/services/` that the
corresponding web app Server Action also calls.

**Rate limiting is real on both auth paths**, verified against the live
database rather than assumed: inserted real log rows and confirmed the
exact count query each auth function runs returns the right number —
tested with an API key at a limit of 2, and separately with a user at
5 requests logged.

**Partner webhooks are real logic — payload, HMAC signature, finding
every distinct partner involved in a multi-source shipment — but
genuinely untested end-to-end.** No real partner webhook receiver
existed to test against in the environment this was built in. Test
with a real endpoint before relying on it.

**Outbound Shopify API calls are built** (`src/lib/shopify-admin.ts`):
product search for the staff product-linking UI
(`/warehouse/products/:id`), and pushing tracking numbers back onto
Shopify orders once a shipment ships — a shipment combining packages
from multiple Shopify orders correctly notifies every one of them, not
just the first. Same honest caveat as partner webhooks: this is a real
implementation matching Shopify's documented Admin API, verified for
correct not-configured fallback behavior, but not tested against an
actual Shopify store — no real store/access token existed to test
against here.

**`openapi.yaml`** exists and validates — 36 paths, 56 operations,
matching the real routes, including `GET/PATCH /api/v1/me` — the
"who am I" bootstrap call every non-web-app client needs and which was
a real gap until this pass: every other endpoint assumed the caller
already knew their own user ID, role, and warehouse code, with nothing
to ask for that after signing in.
