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

**`GET /api/v1/packages/:id/digital-twin`** — Bearer token only.
Module 37 — Section 18. One unified view: weight, dimensions, computed
volumetric/billable weight, photos, packaging handling, every hazard
classification from the linked product, a customs-description draft,
full inspection history (Module 24), and chain-of-custody events
(Module 5) — everything the source document asks for except the
explicitly-hedged "eventually" 3D box visualization.

**`GET/PATCH /api/v1/packages/:id/handling-instructions`** — Bearer
token only. Module 39 — Section 20's per-item consolidation rules.
```json
{
  "holdForFutureShipment": false,
  "packagingPreference": "PRESERVE_RETAIL_PACKAGING",
  "addExtraProtection": true,
  "doNotOpen": true,
  "wantsReturnToSeller": false,
  "notes": "Sealed collectible, please handle carefully"
}
```
`PATCH` upserts — call it again anytime the customer changes their
mind. Distinct from the staff-recorded facts already on the package
(`was_opened`, etc.) — this is what the customer *wants*, not what
already happened.

**`DELETE /api/v1/packages/:id`** — Bearer token only. Only works while
the package is still `EXPECTED`.

**`POST /api/v1/packages/:id/inspection-request`** — Bearer token
only. Module 24 — Section 4's tiered inspection services.
```json
{ "tier": "FREE" | "DETAILED" | "PREMIUM_VIDEO" }
```
Only works for a package already at the warehouse
(`ARRIVED`/`INSPECTION`/`STORED`) — enforced in Postgres, not just this
endpoint.

**`GET/POST /api/v1/staff/packages/:id/inspections`** — Bearer token,
staff only. `GET` returns the full inspection history for a package,
newest first. `POST` records a new inspection (append-only — never
edits a previous one):
```json
{
  "tier": "DETAILED",
  "checklist": { "packageCountCorrect": true, "exteriorDamage": false, "productMatchesOrder": true, "serialNumber": "SN12345" },
  "overallResult": "PASSED",
  "notes": "Serial number matches listing",
  "feeJpy": 500
}
```

**`GET /api/v1/staff/inspection-queue`** — Bearer token, staff only.
Every package with a customer-requested inspection tier set.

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

**`POST /api/v1/consolidations/recommendations`** — Bearer token only.
Module 22 — Smart Consolidation.
```json
{ "packageIds": ["uuid1", "uuid2"] }
```
Returns three real, priced scenarios (cheapest/safest/fastest) plus a
savings comparison — advisory only, doesn't create a job or lock in a
price.

### Shipping

**`GET /api/v1/shipping/rates`** — Bearer token only. Two ways to
specify weight:
```
GET /api/v1/shipping/rates?country=Brazil&weight=3200
GET /api/v1/shipping/rates?country=Brazil&jobId=<uuid>
```
`weight` (grams) if you already know it. `jobId` (a `PACKED` job you
own) is preferred once a job exists — the billable weight (whichever
is higher of actual or dimensional, summed across every box —
Module 19/20) is computed server-side using the exact same formula
`create_shipment_draft` uses, so what you see here is guaranteed to
match what you'd actually be charged. Returns
`{ billableWeightG, options }`, cheapest first.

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
staff only. Generates (or regenerates) the customs declaration. Module
75 — Section 56 extended this with a real description assistant:
declared value now prioritizes the real, package-specific
`declared_value_jpy` over the generic product-catalog default (the
catalog default was previously the only value ever used, even though
a real per-package value already existed and was simply never read).
Any description matching the document's own banned vague terms
("gift," "sample," "miscellaneous product" — even a pre-existing
staff-written one) is rejected and regenerated from real structured
fields: category, material/hazard flags, weight, brand, and the
actual declared value — never a fabricated one, and hazard flags are
always stated, never omitted.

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
`PACKING` → `PACKED`. Accepts one or more boxes (Module 20:
multi-box shipments) — most jobs need exactly one, but nothing stops
a job needing three.
```json
{ "boxes": [{ "boxId": "uuid", "actualWeightKg": 1.2 }] }
```
```json
{ "boxes": [{ "boxId": "uuid-1", "actualWeightKg": 2.0 }, { "boxId": "uuid-2", "actualWeightKg": 1.5 }] }
```

### Personal shopping

Section 12's purchasing modes (Module 31) live entirely inside this
flow — `purchaseMode`/`modeDetails` are just extra fields on the same
request/quotation pipeline, not a separate set of endpoints.

**`GET /api/v1/shopping-requests`** — Bearer token only. Lists the
authenticated customer's own requests, each with its quotation
history.

**`POST /api/v1/shopping-requests`** — Bearer token only. Module 21.
```json
{
  "description": "Pokémon Center exclusive Pikachu plush, sealed",
  "productUrl": "https://...",
  "screenshotUrl": "https://...",
  "size": "M",
  "color": "Yellow",
  "budgetJpy": 5000,
  "preferredDeadline": "2026-12-01",
  "purchaseMode": "BID_FOR_ME",
  "modeDetails": { "maxBidJpy": 50000, "autoBidAuthorized": true, "shippingCostCeilingJpy": 5000, "requiredCondition": "PSA 9 or better", "allowSimilarListing": false }
}
```
`purchaseMode` is one of: `BUY_FOR_ME` (default), `FIND_FOR_ME`,
`NEGOTIATE_FOR_ME`, `BID_FOR_ME`, `VISIT_STORE_FOR_ME`,
`RESERVE_FOR_ME`. `modeDetails` shape depends on the mode — see
migration 0050's column comment for the exact fields each one expects.

**`POST /api/v1/shopping-requests/:id/cancel`** — Bearer token only.
Only works while the request hasn't progressed past `REQUESTED`.

**`POST /api/v1/quotations/:id/approve`** — Bearer token only. Charges
the customer (Stripe, BRL) and moves the request toward purchasing.

**`GET /api/v1/staff/shopping-requests`** — Bearer token, staff only.
The full staff queue, including `purchaseMode` for triage.

**`POST /api/v1/staff/shopping-requests/:id/quote`** — Bearer token,
staff only. Creates a quotation for the request.
```json
{
  "productPriceJpy": 10000, "domesticShippingJpy": 500, "serviceFeeJpy": 800,
  "estimatedIntlShippingJpy": 3200, "estimatedImportTaxBrl": 300,
  "exchangeRateUsed": 0.034, "estimatedTotalBrl": 493.00,
  "quotationType": "PROTECTED",
  "protectionPremiumJpy": 200,
  "guaranteedComponentLabels": ["Hanna service fee", "Domestic shipping to warehouse"],
  "variableComponentLabels": ["Customs/import tax", "Exchange rate", "International shipping remeasurement"],
  "estimatedTotalBrlLow": 754.80,
  "estimatedTotalBrlHigh": 872.61
}
```
`quotationType` is `ESTIMATED` (default) or `PROTECTED` (Module 41 —
Section 22). A `PROTECTED` quotation requires `protectionPremiumJpy`,
enforced in Postgres. `estimatedTotalBrlLow/High` populate the range
an `ESTIMATED` quotation shows the customer ("final cost may vary
between R$X and R$Y") — see the README for what "guaranteed" does and
doesn't mean here.

**`POST /api/v1/staff/shopping-requests/:id/start-purchasing`**,
**`POST /api/v1/staff/shopping-requests/:id/mark-purchased`** — Bearer
token, staff only. Advances the request through purchasing once the
customer has paid.

### Landed cost

**`POST /api/v1/landed-cost/estimate`** — Bearer token only. Module 23
— Section 3's Brazil landed-cost calculator. Doesn't require an
existing shopping request; a standalone "what would this roughly cost"
tool.
```json
{
  "productPriceJpy": 10000,
  "domesticShippingJpy": 500,
  "serviceFeeJpy": 800,
  "estimatedIntlShippingJpy": 3200,
  "weightG": 500,
  "carrierType": "DHL"
}
```
`carrierType` is optional (Module 76 — Section 57) — if a rule exists
specifically for that carrier, it's preferred over a wildcard rule;
otherwise the wildcard rule applies exactly as before. Existing
callers that omit it are unaffected.
Returns a low/high range, not a point estimate, plus the exact rule
version used and whether the exchange rate was live or a fallback.
`destinationCountry` is read from the caller's own profile.

### AI shopping concierge

**`POST /api/v1/concierge/ask`** — Bearer token only. Module 26 —
Section 6. Uses Claude with real web search to find and evaluate
Japanese products on the customer's behalf.
```json
{
  "message": "Find me a Japanese sunscreen for oily skin, under R$150 before international shipping.",
  "conversationHistory": [{ "role": "user", "content": "..." }, { "role": "assistant", "content": "..." }],
  "imageBase64": "...",
  "imageMediaType": "image/jpeg"
}
```
Stateless — resend the full conversation history each turn, nothing
persists server-side. Returns
```json
{
  "reply": "...",
  "suggestions": [
    {
      "productName": "...", "estimatedPriceJpy": 900, "url": "...", "notes": "...",
      "condition": "used, excellent", "sellerConfidence": "HIGH", "tradeoffLabel": "Best value",
      "estimatedFinalCostBrlLow": 780, "estimatedFinalCostBrlHigh": 860,
      "estimatedDeliveryDaysMin": 5, "estimatedDeliveryDaysMax": 8
    }
  ],
  "mocked": false
}
```
`suggestions` may be empty if the model had no specific products to
point to. When multiple viable options exist, the model is instructed
to present a genuine comparison (Module 34 — Section 15) rather than
picking one and stopping — `condition`, `sellerConfidence`, and
`tradeoffLabel` come from the model's own read of the listing.
`estimatedFinalCostBrlLow/High` and `estimatedDeliveryDaysMin/Max` are
computed server-side from real `landed_cost_rules` and `shipping_rates`
data (Modules 23 and 9) — never asked of the model — and are `null` if
the caller's profile has no destination country on file. Requires
`ANTHROPIC_API_KEY` — without it, returns `501` with a clear "not
configured" message rather than failing silently. Search coverage is
the public web, not each marketplace's own internal search — see the
README for the honest limitation on what that means in practice.

### Auction & second-hand marketplace assistant

**`POST /api/v1/listing-analyzer/analyze`** — Bearer token only.
Module 32 — Section 13. Translates a Mercari/Yahoo Auctions/Rakuma
listing and flags known risky Japanese listing phrasing.
```json
{ "listingUrl": "https://jp.mercari.com/...", "listingText": "..." }
```
At least one of the two is required. Returns
```json
{
  "translatedSummary": "...",
  "condition": "used",
  "redFlags": ["Operation not confirmed - seller has not verified the item works"],
  "sellerRestrictions": null,
  "cancellationRules": "...",
  "domesticShippingJpy": 800,
  "auctionTimeRemaining": null,
  "returnsAccepted": false,
  "authenticityConcerns": null,
  "mocked": false
}
```
Requires `ANTHROPIC_API_KEY` — without it, returns `501` with a clear
"not configured" message. Uses real web search when given a URL; see
the README for what hasn't been verified against a real API call yet.

### Product restrictions checker

**`POST /api/v1/product-restrictions/check`** — Bearer token only.
Module 27 — Section 7, extended in Module 77 (Section 58). Doesn't
require an existing package or product row — usable before any
purchase commitment.
```json
{
  "hazards": { "containsBattery": true, "isAerosol": false },
  "hazardsSource": "CUSTOMER_REPORTED",
  "destinationCountry": "Brazil",
  "description": "Portable charger",
  "weightG": 300
}
```
`hazardsSource` is optional (`CATALOG_MATCH`, `CUSTOMER_REPORTED`, or
`UNKNOWN`, defaulting to `UNKNOWN`) — it never affects whether the
item is blocked (`hasAnyBlocker` still depends only on
`restriction_level`/a real `prohibited_items` match, not on
verification freshness), only whether `needsHumanReview` and
`reviewReason` are set. Anything short of a confirmed catalog match
gets `needsHumanReview: true` — the honest default for most real
callers, since hazard data usually comes from a customer's own
description or an unmatched listing, not a verified warehouse item.
Returns compatible/incompatible carriers per hazard flag (against
`carrier_restrictions` — see the admin section below, seed rows are
unverified placeholders), any `prohibited_items` matches (each now
carrying its own `sourceDescription`/`needsVerification`), whether the
item is "oversized" (doesn't fit any active box), and plain-language
alternatives.

### Pre-purchase risk report

**`POST /api/v1/pre-purchase-risk/check`** — Bearer token only. Module
33 — Section 14. Composes Module 25 (seller risk) and Module 27
(product restrictions) into one combined rating.
```json
{
  "hazards": { "containsBattery": true, "isTemperatureSensitive": false, "isHighCounterfeitRiskCategory": false },
  "destinationCountry": "Brazil",
  "sellerRiskAssessmentId": "uuid",
  "noTrackingInJapan": true,
  "longDomesticDeliveryExpected": false,
  "weightG": 300
}
```
Returns
```json
{
  "overallRating": "MEDIUM",
  "summary": "Hanna Risk Rating: Medium. The seller has some mixed signals worth a second look. ...",
  "productRiskFlags": ["Contains battery"],
  "sellerRisk": { "...": "the linked seller_risk_assessments row, or null" },
  "shippingRiskFlags": ["No tracking within Japan"],
  "restrictionCheck": { "...": "same shape as /product-restrictions/check's response" }
}
```

### Price intelligence

**`POST /api/v1/price-intelligence/check`** — Bearer token only. Module
35 — Section 16.
```json
{
  "productName": "Test Comparison Widget",
  "currentPriceJpy": 8000,
  "destinationCountry": "Brazil"
}
```
Returns typical/lowest observed prices computed from real accumulated
history (`price_observations`), a landed-cost estimate (Module 23),
and a Brazil reference price if staff have researched one — `null`
fields mean genuinely no data yet, never a guess.

**`GET/POST /api/v1/admin/brazil-reference-prices`**,
**`DELETE /api/v1/admin/brazil-reference-prices/:id`** — `GET` staff,
`POST`/`DELETE` ADMIN only. Manual staff research — this build has no
live Brazilian marketplace data access.
```json
{ "productName": "...", "priceBrlLow": 800, "priceBrlHigh": 900, "sourceDescription": "Checked on Mercado Livre" }
```

### "Wait or ship?"

**`GET /api/v1/wait-or-ship`** — Bearer token only. Module 36 —
Section 17. No body needed — evaluates the authenticated customer's
own `STORED` packages against any pending (`APPROVED`/`PURCHASING`)
requests. Returns a `SHIP_NOW`/`WAIT`/`INSUFFICIENT_DATA`
recommendation with a plain-language summary, real ship-now pricing
(Module 22), and an explicit estimate — not a fabricated number — for
potential savings or weight-tier risk from waiting.
`storageFeeNote`/`exchangeRateNote` explicitly flag the two factors
this build doesn't track (storage fees past the free period, and
exchange-rate trend) rather than silently omitting them.

### Packaging studio

**`POST /api/v1/packaging-studio/compare`** — Bearer token only.
Module 38 — Section 19.
```json
{ "packageIds": ["uuid"], "destinationCountry": "Brazil", "carrier": "DHL" }
```
Returns all five policies (Economy/Balanced/Collector/Maximum
Protection/Eco) with the box each one actually needs, a real price
from the matching `shipping_rates` bracket, and a risk level that
depends on whether the selection includes fragile items — computed via
the same `fitBoxForPackages` function Module 9/22 already uses, not a
separate estimate.

### Shipment scenario builder

**`POST /api/v1/shipment-scenarios`** — Bearer token only. Module 40 —
Section 21.
```json
{ "packageIds": ["uuid"] }
```
Returns three structurally different box-grouping plans (not
carrier/price variations on the same box — see `/consolidations` for
that): Scenario A (one consolidated box), Scenario B (fragile items
separated, `null` if the selection doesn't mix fragile and
non-fragile), and Scenario C (send items not flagged
`hold_for_future_shipment` now, `null` if nothing is flagged). Every
scenario includes a plain-language `explanation`.

### Returns & claims

**`GET /api/v1/claims`** — Bearer token only. Lists the authenticated
customer's own claims.

**`POST /api/v1/claims`** — Bearer token only. Module 28 — Section 8.
```json
{ "claimType": "DAMAGED_PRODUCT", "description": "The figure arrived with a cracked base", "requestedResolution": "REFUND" }
```
`claimType` is one of: `INCORRECT_ITEM`, `DAMAGED_PRODUCT`,
`MISSING_ACCESSORY`, `SELLER_CANCELLATION`, `MARKETPLACE_DISPUTE`,
`RETURN_TO_SELLER`, `INTERNATIONAL_SHIPPING_CLAIM`, `LOST_PACKAGE`,
`CUSTOMS_DOCUMENTATION_PROBLEM`.

**`GET /api/v1/claims/:id`** — Bearer token only. Returns the claim,
its evidence, and its full timeline together.

**`POST /api/v1/claims/:id/evidence`** — Bearer token only. Only works
while the claim isn't `RESOLVED`/`REJECTED`/`CLOSED` — enforced in
Postgres.
```json
{ "fileUrl": "https://...", "fileType": "photo", "description": "..." }
```

**`GET /api/v1/staff/claims`** — Bearer token, staff only. Every
customer's claims, for the staff queue.

**`PATCH /api/v1/staff/claims/:id`** — Bearer token, staff only.
```json
{
  "status": "RESOLVED", "refundStatus": "APPROVED", "refundAmountJpy": 5000, "resolutionNotes": "...",
  "responsibleParty": "SELLER", "expectedResponseDate": "2026-08-16"
}
```
Status changes and `resolved_at` are logged/set automatically by
database triggers, not by this endpoint. `responsibleParty` (Module 60
— Section 41) is one of `HANNA`, `SELLER`, `CARRIER`, `CUSTOMER`.

**`POST /api/v1/staff/claims/:id/events`** — Bearer token, staff only.
Manual addition to the "actions taken" timeline, alongside the
automatic entries the database logs on its own.
```json
{ "action": "CONTACTED_SELLER", "notes": "Asked about their return policy" }
```

**Evidence checklist and seller/carrier communication log (Module
60)** — no separate REST endpoint; both are read directly from
`claim_type_evidence_requirements` and `claim_communications` via RLS
within the staff and customer claim detail pages, same pattern as
Module 56's WhatsApp message history. The evidence checklist is
informational (what's typically needed per claim type), not an
auto-matched progress indicator — there's no reliable way to
programmatically confirm an item's actually been provided from a free-
text upload description.

**`GET/POST /api/v1/packages/:id/return-request`** — Bearer token
only. Module 61 — Section 42. `GET` returns the current return
request (if any) plus `originalPaidBrl`, traced through Module 42's
real ledger (package → request → quotation → `PRODUCT_PAYMENT`
entry), not a fabricated figure. `POST` starts a new return
evaluation.

**`PATCH /api/v1/staff/return-requests/:id`** — Bearer token, staff
only.
```json
{
  "status": "RETURN_REQUESTED", "sellerReturnDeadline": "2026-08-25",
  "estimatedJpReturnShippingJpy": 800, "hannaHandlingFeeJpy": 1500,
  "sellerRefundAmountJpy": 9000, "nonRefundableNotes": "..."
}
```
Return shipping cost, handling fee, and seller refund are honestly
staff-entered per case — no real Japan-domestic shipping rate data
exists anywhere in this build.

**`GET/POST /api/v1/packages/:id/disposition`** — Bearer token only.
Module 62 — Section 43. `GET` returns the current disposition request
for the package, if any. `POST`:
```json
{ "dispositionType": "RETURN_TO_SELLER" }
```
`dispositionType` is one of `RELIST_JP_MARKETPLACE`,
`SELL_TO_HANNA_CUSTOMER`, `RETURN_TO_SELLER`, `DONATE`, `RECYCLE`,
`DISPOSE`, `HOLD_FOR_FUTURE_SHIPMENT`. Choosing `RETURN_TO_SELLER`
creates a real Module 61 `return_requests` row through its own
`createReturnRequest` function and links it — not a duplicate
tracking system. `SELL_TO_HANNA_CUSTOMER` records intent only; Section
44 builds the actual marketplace.

**`PATCH /api/v1/staff/disposition-requests/:id`** — Bearer token,
staff only.
```json
{ "status": "COMPLETE", "resaleFeeJpy": 500, "proceedsJpy": 3000 }
```

### Hanna internal marketplace

**`GET/POST /api/v1/marketplace/listings`** — Bearer token only.
Module 63 — Section 44. `GET` returns every active listing, with real
composed data (photo, product name, weight) — not seller-entered
descriptions. `POST`:
```json
{ "packageId": "uuid", "priceBrl": 250.00, "description": "...", "dispositionRequestId": "uuid" }
```

**`GET /api/v1/marketplace/listings/:id`** — Bearer token only. Full
listing detail including the real inspection result (Module 24).

**`POST /api/v1/marketplace/listings/:id/cancel`** — Bearer token
only, restricted to the listing's own seller via RLS.

**`POST /api/v1/marketplace/listings/:id/purchase`** — Bearer token
only. Creates a real Stripe Checkout session (`createPaymentCheckoutSession`,
the same function every other payment flow uses) and a
`PENDING_PAYMENT` purchase record.
```json
{ "checkoutUrl": "https://checkout.stripe.com/...", "mocked": false }
```
**Ownership only reassigns after Stripe's webhook confirms real
payment** — `complete_marketplace_purchase`, called exclusively from
`/api/webhooks/stripe`, the same security model as
`mark_quotation_approved`. Never happens client-side or synchronously
with this endpoint.

### B2B purchasing accounts

**`GET/POST /api/v1/business-accounts`** — Bearer token only. Module
64 — Section 45. `GET` returns the caller's own accounts. `POST`:
```json
{ "companyName": "Acme Imports", "businessType": "RETAILER", "taxId": "..." }
```
`businessType` is one of `RETAILER`, `BEAUTY_SALON`,
`COLLECTIBLE_STORE`, `FASHION_BOUTIQUE`, `CONTENT_CREATOR`,
`RESTAURANT`, `SPECIALTY_IMPORTER`, `PROFESSIONAL_BUYER`. Creates the
account and adds the caller as its first `OWNER` atomically.

**`GET/POST /api/v1/business-accounts/:id/members`** — Bearer token
only; `GET` restricted to fellow members, `POST` restricted to the
account's own `OWNER` via RLS.
```json
{ "userId": "uuid", "role": "MEMBER", "approvalLimitBrl": 500.00 }
```

**`GET/POST /api/v1/business-accounts/:id/purchase-orders`** — Bearer
token only, restricted to fellow members.
```json
{ "costCenter": "Marketing", "lineItems": [{ "description": "...", "quantity": 2, "estimatedUnitPriceBrl": 150.00 }] }
```
Creates a `DRAFT`. Call `/api/v1/purchase-orders/:id/submit` to apply
the real approval-limit rule.

**`POST /api/v1/purchase-orders/:id/submit`** — Bearer token only.
Auto-approves if the submitter's own `approval_limit_brl` covers the
total, or if they're an `OWNER`; otherwise escalates to
`PENDING_APPROVAL`.

**`POST /api/v1/purchase-orders/:id/approve`** — Bearer token only.
Rejects with a 403 if the caller isn't an `OWNER` or `APPROVER` on the
order's business account — enforced inside the `SECURITY DEFINER`
function itself, not just by RLS.

### White-label concierge

**`GET/POST /api/v1/admin/partners`** — staff only. Module 66 —
Section 47. `POST`:
```json
{ "partnerName": "Acme Travel", "partnerType": "TRAVEL_COMPANY", "contactEmail": "..." }
```
`partnerType` is one of `JAPANESE_RETAILER`, `BRAZILIAN_STORE`,
`INFLUENCER`, `TRAVEL_COMPANY`, `BEAUTY_PROFESSIONAL`,
`MARKETPLACE_COMMUNITY`.

**`POST /api/v1/admin/partners/:id/members`** — staff only.
```json
{ "userId": "uuid", "role": "STAFF" }
```

**`PATCH /api/v1/admin/partners/:id/revenue-share-rate`** — staff
only at the route, but real enforcement is a database trigger
requiring a genuine `ADMIN` session, verified live (a `WAREHOUSE`
session's identical write was silently reverted).
```json
{ "rate": 0.15 }
```

**`GET /api/v1/partners/mine`** — Bearer token only. The caller's own
partner memberships.

**`POST /api/v1/partners/:id/claim-referral`** — Bearer token only.
Succeeds exactly once per customer — a second call to a different
partner is a silent no-op.

**`GET /api/v1/partners/:id/customer-overview`** — Bearer token only.
Section 47's "customer data exchange," built as a real, scoped,
read-only overview of referred customers' order status — not a
real-time webhook exchange. Authorization is verified explicitly
(`is_partner_member()`, called through the caller's own restricted
client) before elevating to a service-role client for the actual
cross-customer read, since a partner member is an ordinary
customer-role user and normal RLS would otherwise silently return
nothing rather than error.

### Warehouse appointment and pickup

**`GET/POST /api/v1/warehouse-appointments`** — Bearer token only.
Module 67 — Section 48. `GET` returns the caller's own appointments.
`POST`:
```json
{
  "appointmentType": "PICKUP", "scheduledAt": "2026-08-20T14:00:00Z",
  "packageIds": ["uuid"], "deliveryDestinationType": "HOTEL", "deliveryAddress": "..."
}
```
`appointmentType` is `PICKUP` or `LOCAL_DELIVERY`.
`deliveryDestinationType` (only relevant for `LOCAL_DELIVERY`) is one
of `HOTEL`, `AIRPORT`, `TEMPORARY_RESIDENCE`.

**`GET /api/v1/staff/warehouse-appointments`** — staff only. Every
upcoming appointment.

**`POST /api/v1/staff/warehouse-appointments/:id/confirm`** — staff
only.

**`POST /api/v1/staff/warehouse-appointments/:id/complete`** — staff
only, enforced inside the database function itself (not just this
route) — a customer's own direct attempt to call the underlying RPC
was verified live to be rejected outright.
```json
{ "identityVerificationMethod": "Passport verified in person" }
```
For a `PICKUP` appointment, this genuinely updates every linked
package's status to `PICKED_UP_LOCALLY` — a real, distinct status from
international `SHIPPED`, verified live against real data.

### Store-in-Japan concierge

**`GET/POST /api/v1/store-visits`** — Bearer token only. Module 68 —
Section 49. `POST`: `{ "description": "..." }`.

**`POST /api/v1/staff/store-visits/:id/confirm-availability`** —
staff only, enforced server-side too. `{ "serviceFeeJpy": 5000 }`.

**`POST /api/v1/store-visits/:id/authorize-spending`** — Bearer token
only, enforced server-side that this is the requesting customer and
that the limit covers the confirmed service fee.
`{ "spendingLimitJpy": 30000 }`.

**`POST /api/v1/staff/store-visits/:id/media`** — staff only. "Customer
receives live photos or video" — the real evidence an approval
decision is based on. `{ "mediaType": "PHOTO", "mediaUrl": "...", "notes": "..." }`.
**`GET /api/v1/store-visits/:id/media`** — Bearer token only, restricted
to the request's own owner via RLS.

**`POST /api/v1/staff/store-visits/:id/record-finding`** — staff
only, enforced server-side too. Also callable again while still
awaiting the customer's decision, to correct a price — a real gap
found and fixed by live testing.
`{ "observedPriceJpy": 20000 }`.

**`POST /api/v1/store-visits/:id/approve`** — Bearer token only. The
real ceiling enforcement this whole workflow exists for: rejects if
the observed price plus service fee exceeds the customer's own
authorized limit, verified live against both a rejected over-limit
case and an accepted in-budget one.

**`POST /api/v1/store-visits/:id/purchase-checkout`** — Bearer token
only. Real Stripe checkout for the final amount
(`createPaymentCheckoutSession`, the same function every other
payment flow uses). "Purchased" only becomes real once the webhook
confirms payment — never at this endpoint directly.

**`GET /api/v1/staff/store-visits`** — staff only. Every active
(non-terminal) request.

### Limited-release command center

**`GET /api/v1/limited-releases`** — Bearer token only. Module 69 —
Section 50. Every release (launch calendar).

**`POST /api/v1/admin/limited-releases`** — staff only.
```json
{
  "productName": "...", "launchAt": "2026-09-01T00:00:00Z",
  "entryDeadline": "2026-08-28T00:00:00Z", "quantityAvailable": 50, "priceJpy": 15000
}
```

**`POST /api/v1/admin/limited-releases/:id/open-entries`** — staff
only.

**`POST /api/v1/limited-releases/:id/enter`** — Bearer token only.
`{ "backupChoiceNotes": "..." }` (optional). A real upfront Stripe
charge — "customer spending authorization" honestly means a full
charge here, since no payment-intent-with-manual-capture mechanism
exists anywhere in this build.

**`GET /api/v1/limited-releases/:id/my-entry`** — Bearer token only.
The caller's own entry status, if any.

**`POST /api/v1/admin/limited-releases/:id/run-drawing`** — staff
only, enforced inside the database function itself too. Real fair
selection when oversubscribed, real automatic `REFUND_TO_WALLET`
credit for everyone who doesn't win — verified live against a real
5-entries-for-2-spots fixture: exactly 2 won, exactly 3 lost, each
losing entry's refund tied back to the correct entry and never a
winning one.

### Loyalty, membership & Hanna Smart Box

**`GET /api/v1/loyalty`** — Bearer token only. Module 30. The
authenticated customer's own tier, points balance, and full
transaction history.

**`GET /api/v1/smart-box`** — Bearer token only. "What's the best way
to send everything currently in my warehouse?" — no body needed,
automatically pulls every `STORED` package the caller owns. Composes
Module 22 (Smart Consolidation) and Module 27 (restrictions checker)
rather than duplicating their logic.

**`PATCH /api/v1/admin/users/:id/membership`** — Bearer token, staff
only.
```json
{ "tier": "PLUS" }
```
The database itself enforces this can't be set any other way — a
guard trigger blocks a customer setting their own `membership_tier`
directly, even via a raw client call. See the README for the real bug
this closes.

**`POST /api/v1/admin/users/:id/loyalty-points`** — Bearer token,
staff only. Manual adjustment (positive or negative).
```json
{ "points": -50, "notes": "Applied toward service fee" }
```

### Financial ledger

**`GET /api/v1/ledger`** — Bearer token only. Module 42 — Section 23.
```json
{
  "entries": [{ "entryType": "PRODUCT_PAYMENT", "referenceType": "QUOTATION", "amount": 493.00, "currency": "BRL", "description": "...", "createdAt": "..." }],
  "totals": { "totalChargedJpy": 6800, "totalChargedBrl": 493.00, "totalCreditedJpy": 3000, "totalCreditedBrl": 0 }
}
```
Every entry is trigger-generated from a real payment event — never
fabricated. Negative `amount` means a credit/refund. Storage fees,
packaging fees, insurance, and marketplace fees have no automated
billing anywhere in this build, so they're genuinely absent rather
than faked — see the README.

### Hanna Wallet

**`GET /api/v1/wallet`** — Bearer token only. Module 43 — Section 24.
```json
{
  "totalBalanceBrl": 425.50,
  "reservedBrl": 150.00,
  "availableBrl": 275.50,
  "autoApprovalLimitJpy": 10000,
  "transactions": [{ "transactionType": "CASHBACK", "amountBrl": 9.86, "notes": "...", "createdAt": "..." }],
  "reservations": [{ "amountBrl": 150.00, "status": "ACTIVE", "notes": "..." }]
}
```
Internal store credit, not a held-funds account — see the README for
the honesty boundary this follows. Balance is always computed from the
transaction ledger, never stored. `autoApprovalLimitJpy` is
informational only; no purchase flow currently skips customer
confirmation based on it. There is no customer-facing write endpoint —
deposits, cashback, promotional credits, referral rewards, and
refunds-to-wallet are all staff-initiated (matching "internal credits,
not a bank"), and cashback itself is auto-credited by the same
database triggers that log the financial ledger above.

### Shared consolidation

**`POST /api/v1/consolidation-groups`** — Bearer token only. Module
44 — Section 25. Caller becomes the group administrator.
```json
{ "name": "Anime figure group buy", "costAllocationMethod": "ACTUAL_WEIGHT" }
```
`costAllocationMethod` is one of `ACTUAL_WEIGHT`, `VOLUMETRIC`,
`PRODUCT_VALUE`, `EQUAL_SHARE` (default), `CUSTOM`.

**`POST /api/v1/consolidation-groups/:id/members`** — Bearer token
only, admin only (RLS-enforced). `{ "customerId": "uuid" }`

**`POST /api/v1/consolidation-group-members/:memberId/respond`** —
Bearer token only, restricted to the invitee's own membership row.
`{ "accept": true }`

**`GET /api/v1/consolidation-groups/:id/contributions`** — Bearer
token only. Full group detail: members and every contributed package
with its weight/volume/declared value.

**`POST /api/v1/consolidation-groups/:id/contributions`** — Bearer
token only, restricted to an accepted member contributing their own
package (enforced in Postgres, not just this endpoint).
`{ "packageId": "uuid" }`

**`POST /api/v1/consolidation-groups/:id/cost-shares`** — Bearer token
only.
```json
{ "totalShippingCostJpy": 10000 }
```
Real cost-split math from real package data. Does not move any money —
settle manually through `/api/v1/wallet`.

### Community group buys

**`GET /api/v1/group-buys`** — Bearer token only. Module 45 — Section
26. Every `OPEN`/`MINIMUM_MET` campaign.

**`POST /api/v1/group-buys/:id/join`** — Bearer token only.
```json
{ "quantity": 1, "successUrl": "https://...", "cancelUrl": "https://..." }
```
Creates a `PENDING_PAYMENT` participation (validated: campaign open,
not past deadline, not full) and a real Stripe checkout session.
Returns `{ "checkoutUrl": "..." }`. Only the verified Stripe webhook
ever marks a participation `PAID`.

**`GET/POST /api/v1/staff/group-buys`** — `GET` staff only (every
campaign regardless of status), `POST` staff only (create a campaign).
```json
{
  "title": "Limited cosmetics restock", "minParticipants": 10, "maxParticipants": 30,
  "deadline": "2026-09-01", "estimatedPriceBrl": 89.90,
  "refundConditions": "Full refund to Hanna Wallet if minimum isn't reached by the deadline.",
  "shippingEstimateDaysMin": 14, "shippingEstimateDaysMax": 21
}
```

**`POST /api/v1/staff/group-buys/:id/finalize`** — Bearer token, staff
only.
```json
{ "outcome": "FINALIZED" }
```
`CANCELLED` refunds every `PAID` participant to their Hanna Wallet
(same currency, no conversion — Module 43) and marks them `REFUNDED`.

### Personal sourcing agent

**`GET/POST /api/v1/sourcing-requests`** — Bearer token only. Module
46 — Section 27.
```json
{
  "description": "Sealed version of this collectible, mint condition",
  "maxPriceBrl": 400.00,
  "conditionRequirement": "Sealed, mint condition",
  "autoApprovalEnabled": false
}
```
`autoApprovalEnabled`/`autoApprovalBudgetBrl` are recorded but never
trigger automatic purchasing — see the README for why.

**`GET /api/v1/sourcing-requests/:id/findings`** — Bearer token only,
restricted to the request's own owner via RLS.

**`PATCH /api/v1/sourcing-requests/:id/status`** — Bearer token only,
restricted to the request's own owner via RLS.
```json
{ "status": "PAUSED" }
```

### Image-based shopping

**`POST /api/v1/image-identification/identify`** — Bearer token only.
Module 47 — Section 28.
```json
{ "imageBase64": "...", "imageMediaType": "image/jpeg", "imageUrl": "https://..." }
```
`imageUrl` must already point to an uploaded image (the customer
Server Action uploads to the `identification-images` bucket first).
Returns the persisted row plus a `summary` field. `confidenceLevel`
(`HIGH`/`MEDIUM`/`LOW`) and `needsHumanReview` come directly from the
model's own stated confidence — anything short of `HIGH` is
automatically flagged for staff review, never presented as a confirmed
identification. `expectedLandedCostBrlLow/High` only populate when a
real JPY price was found among current sellers, computed via Module
23's calculator. Also writes a real `recommendation_confidence` row
(Module 70 — Section 51) — see below.

### Recommendation confidence

**`GET /api/v1/recommendation-confidence/:referenceId`** — Bearer
token only, restricted to the assessment's own owner via RLS. Module
70 — Section 51.
```json
{
  "referenceType": "PRODUCT_IDENTIFICATION", "confidenceScore": 94,
  "evidenceUsed": "Matched from packaging, barcode and brand catalog.",
  "missingInformation": "Shade number is not visible and requires customer confirmation.",
  "isAutomated": true, "lastVerifiedAt": "2026-08-15T..."
}
```
`confidenceScore` is honestly a mapped value from the model's real
HIGH/MEDIUM/LOW self-assessment (90/60/30), not an independently
AI-generated percentage — see the README for why fabricating one
would be dishonest. Currently only written by product identification
(Module 47); ingredient analysis and customs classification are named
in the source document but not yet wired in.

### Warehouse exception management

**`GET/POST /api/v1/staff/warehouse-exceptions`** — staff only.
Module 73 — Section 54. `GET` returns every open/in-progress
exception. `POST`:
```json
{
  "exceptionType": "DAMAGED_ARRIVAL", "packageId": "uuid", "customerId": "uuid",
  "description": "...", "ownerId": "uuid", "deadline": "2026-08-20T00:00:00Z"
}
```
`exceptionType` is one of `UNKNOWN_RECIPIENT`,
`TRACKING_NOT_REGISTERED`, `DAMAGED_ARRIVAL`, `WRONG_PRODUCT`,
`MISSING_PRODUCT`, `RESTRICTED_PRODUCT`, `DANGEROUS_GOODS`,
`EXCESSIVE_DIMENSIONS`, `UNPAID_ORDER`, `STORAGE_DEADLINE_REACHED`,
`SELLER_INVOICE_MISSING`, `CUSTOMER_INSTRUCTIONS_UNCLEAR`,
`CUSTOMS_INFORMATION_INCOMPLETE`. Purely internal — no customer-facing
read path exists at all.

**`POST /api/v1/staff/warehouse-exceptions/:id/assign`** — staff
only. `{ "ownerId": "uuid" }`.

**`POST /api/v1/staff/warehouse-exceptions/:id/resolve`** — staff
only. `{ "resolutionNotes": "...", "status": "RESOLVED" }` — `status`
is `RESOLVED` or `CANNOT_RESOLVE`.

**`POST /api/v1/staff/warehouse-exceptions/detect`** — staff only.
Scans for the two automatically-detectable exception types
(`UNKNOWN_RECIPIENT`, `STORAGE_DEADLINE_REACHED`) and creates any that
don't already have an open exception for the same package — verified
live to skip duplicates correctly. Also runs daily via
`GET /api/cron/detect-warehouse-exceptions`.

### Fraud and abuse protection

**`GET/POST /api/v1/staff/fraud-review`** — staff only. Module 74 —
Section 55. `GET` returns every open/in-review flag, highest risk
first. `POST`:
```json
{
  "riskType": "PROHIBITED_PRODUCT", "customerId": "uuid",
  "referenceType": "PACKAGE", "referenceId": "uuid",
  "riskScore": 80, "riskSignals": ["..."], "description": "..."
}
```
`riskType` is one of `STOLEN_PAYMENT_METHOD`, `CHARGEBACK`,
`ACCOUNT_TAKEOVER`, `RESHIPPING_FRAUD`, `COUNTERFEIT_DECLARATION`,
`PROHIBITED_PRODUCT`, `SUSPICIOUS_HIGH_VALUE`, `MULTIPLE_ACCOUNTS`,
`MISMATCHED_IDENTITY`, `ILLEGAL_UNDERVALUATION_REQUEST`,
`SELLER_COLLUSION_PATTERN`. No customer-facing read path exists at
all, deliberately — a flagged customer must never learn they've been
flagged; verified live that even the flagged customer's own session
sees zero rows.

**`POST /api/v1/staff/fraud-review/:id/resolve`** — staff only.
`{ "resolutionNotes": "...", "status": "CLEARED" }` — `status` is
`CLEARED`, `CONFIRMED_ABUSE`, or `ACCOUNT_ACTIONED`.

**`POST /api/v1/staff/fraud-review/detect`** — staff only. Scans for
the three real, detectable risk signals (suspicious high-value
`PRODUCT_PAYMENT` totals, prohibited products, marketplace seller
collusion patterns) and creates flags for any that don't already have
an open flag for the same customer/risk type. Also runs daily via
`GET /api/cron/detect-fraud-signals`. The other eight risk types are
real, fully-tracked manual flags only — see the README for exactly
why (Stripe's own domain, no session tracking, or structurally
undetectable given this build's one-address-per-profile data model).

### Customer service memory

**`GET/PATCH /api/v1/customer-service-memory`** — Bearer token only.
Module 79 — Section 60. `GET` returns the caller's own stored
preferences, if any. `PATCH`:
```json
{
  "wantsOriginalPackaging": true, "acceptsMinorCosmeticDamage": false,
  "collectsSealedItems": true, "keepInvoicesAndDocumentation": true,
  "preferredCarrier": "DHL", "carrierPriceThresholdBrl": 80, "notes": "..."
}
```
An upsert, not a growing log — one row per customer, always editable.
`collectsSealedItems` and `keepInvoicesAndDocumentation` are pre-filled
as real defaults on Module 39's handling-instructions form whenever no
per-package instruction exists yet for that specific package.
`carrierPriceThresholdBrl` is stored and customer-editable but not yet
surfaced as a live annotation on the smart-box shipping comparison —
an honest, named gap, not a silent one.

### Service marketplace

**`GET/POST /api/v1/services`** — Bearer token only. Module 81 —
Section 62. `GET` returns the caller's own service requests. `POST`:
```json
{ "packageId": "uuid", "serviceType": "SNEAKER_CONDITION_INSPECTION", "customerNotes": "..." }
```
`serviceType` is one of `AUTHENTICATION`, `ELECTRONICS_TESTING`,
`CLOTHING_MEASUREMENTS`, `SNEAKER_CONDITION_INSPECTION`,
`WATCH_INSPECTION`, `BEAUTY_INGREDIENT_ANALYSIS`,
`COLLECTIBLE_GRADING_PREPARATION`, `JAPANESE_WARRANTY_REGISTRATION`,
`ENGRAVING`, `GIFT_WRAPPING`, `REPAIR`, `CLEANING`,
`PROFESSIONAL_PHOTOGRAPHY`.

**`GET /api/v1/staff/services`** — staff only. Every active
(non-terminal) service request.

**`POST /api/v1/staff/services/:id/confirm`** — staff only, enforced
server-side too. `{ "providerName": "...", "priceJpy": 5000 }`.

**`POST /api/v1/services/:id/checkout`** — Bearer token only. Real
Stripe checkout for the confirmed price
(`createPaymentCheckoutSession`, the same function every other
payment flow uses). The package only genuinely moves to
`OUT_FOR_SERVICE` once the webhook confirms payment — never at this
endpoint directly, verified live against a simulated webhook call.

**`POST /api/v1/staff/services/:id/complete`** — staff only. Marks
the service itself done — the item may still be physically with the
provider at this point. `{ "staffNotes": "..." }`.

**`POST /api/v1/staff/services/:id/return-to-warehouse`** — staff
only, enforced inside the database function itself too. The real
"Hanna coordinates the service and tracks the product before
returning it to the warehouse" moment — verified live to move the
actual package back to a real warehouse status, not just the request
record. `{ "returnPackageStatus": "STORED" }`.

### Customer-visible service-level commitments

**`GET /api/v1/service-level-commitments`** — Bearer token only.
Module 82 — Section 63. All five real, staff-editable commitment
definitions (`expectedBusinessDays`, matching the document's own
stated thresholds).

**`GET /api/v1/packages/:id/inspection-sla`** — Bearer token only,
scoped by the same RLS as the underlying `packages` row — an
unrelated customer's request returns `null`, not another customer's
data. Real on-track/at-risk/missed status for a package's detailed
inspection, computed with real business-day math (weekends excluded;
no Japanese/Brazilian holiday calendar exists in this build, a stated
limitation).

**`GET /api/v1/claims/:id/response-sla`** — Bearer token only, same
RLS-scoping guarantee. Real status for a claim's first response,
measured as elapsed time to the earliest `claim_communications` entry
— a documented, honest proxy for "someone responded," not a dedicated
first-response field.

Only three of the five named commitments are computed as a live
status — see the README for exactly why "package registration" and
"standard photos" aren't reliably measurable in this system's current
architecture, and why "consolidation" has a working function but isn't
exposed via its own endpoint yet.

### Performance guarantee credits

**`GET /api/v1/performance-guarantee-credits`** — Bearer token only.
Module 83 — Section 64. The caller's own credits, if any — a real,
automatic wallet credit issued whenever Hanna misses one of the three
commitments genuinely under its own control (detailed inspection,
consolidation, claim response; carrier and customs delays are
explicitly out of scope, matching the document's own framing).

**`POST /api/v1/staff/performance-guarantee-credits/detect`** — staff
only. Scans for any operation past its committed business days —
completed late, or still pending and already overdue — and issues a
real credit via `wallet_transactions`
(`PERFORMANCE_GUARANTEE_CREDIT`). Skips any operation already
credited, enforced by a real unique constraint on `(operation_type,
reference_id)`, verified live: an identical second insert attempt
failed with a real constraint violation, not just assumed safe from
the schema. Also runs daily via
`GET /api/cron/detect-performance-guarantee-credits`.

### Sustainability dashboard

**`GET /api/v1/sustainability`** — Bearer token only. Module 84 —
Section 65. Real, computed numbers, not estimates:
```json
{
  "packagesConsolidated": 12, "packagingVolumeRemovedCm3": 9000,
  "materialsReusedCount": 3, "shippingWeightReductionG": 1800,
  "ecoPackagingSelections": 4
}
```
`packagingVolumeRemovedCm3` and `shippingWeightReductionG` are two
honest lenses on the same real volume difference (sum of what each
package would have needed shipped separately, minus the one final box
actually used) — the latter converted with the same dimensional-weight
formula carriers use to calculate shipping cost. Verified against a
real, hand-built fixture: two 25×20×15cm packages consolidated into a
real 30×20×10cm box produced exactly 9,000cm³ removed.

### Order timeline

**`GET /api/v1/shopping-requests/:id/timeline`** — Bearer token only,
scoped by the same RLS as the underlying `personal_shopping_requests`
row. Module 87 — Section 68. Real, composed events from the full
request → quotation → package → consolidation → shipment chain, sorted
chronologically:
```json
[
  { "label": "Request submitted", "timestamp": "2026-08-06T...", "detail": "..." },
  { "label": "Quotation sent", "timestamp": "2026-08-06T...", "detail": "Estimated quotation — R$493.00" },
  { "label": "Quotation approved & paid", "timestamp": "2026-08-06T...", "detail": null },
  { "label": "Package arrived at warehouse", "timestamp": "2026-08-09T...", "detail": "..." },
  { "label": "Packed for shipping", "timestamp": "2026-08-13T...", "detail": null },
  { "label": "Shipment departed", "timestamp": "2026-08-14T...", "detail": "DHL — ..." },
  { "label": "Delivered", "timestamp": "2026-08-15T...", "detail": null }
]
```
This system has no single "order" entity — a purchase is a real chain
of separately linked records, and this composes them into one
chronological view rather than requiring a new table. Verified against
a real, fully-linked fixture spanning all five records before being
trusted.

### Beauty-specific purchasing intelligence

**`GET /api/v1/beauty-intelligence/:productId`** — Bearer token only.
Module 48 — Section 29. Cross-references the product's beauty fields
against the authenticated customer's own profile — always the
caller's own profile, never another customer's.
```json
{
  "productPurpose": "moisturizing",
  "skinTypeSuitable": true,
  "hairTypeSuitable": null,
  "ingredients": ["Water", "Glycerin", "Fragrance"],
  "allergenConflicts": [],
  "containsFragrance": true,
  "fragranceConflict": true,
  "productSize": "150g",
  "expirationInfo": "24 months after opening",
  "isRefillable": false,
  "similarOwnedProducts": [{ "packageId": "uuid", "productName": "..." }],
  "restrictionCheck": { "hasAnyBlocker": false, "compatibleCarriers": ["DHL", "JAPAN_POST_EMS"], "...": "..." },
  "summary": "This product is suitable for your dry, sensitive skin profile. However, it contains fragrance, which you previously asked Hanna to avoid."
}
```
`skinTypeSuitable`/`hairTypeSuitable` are `null` when there isn't
enough data to judge (no suitability list on the product, or no type
set on the customer's profile) — never defaulted to `true` or `false`
when genuinely unknown. Beauty profile fields
(`skinType`/`hairType`/`knownAllergens`/`avoidFragrance`/
`beautyNotes`) are set from the customer profile page
(`/customer/profile`) via a Server Action, not a public REST
endpoint — same as the rest of that page's fields.

### Routine shopping

**`GET /api/v1/routine-templates`** — Bearer token only. Module 49 —
Section 30. Every template with its ordered steps.

**`GET/POST /api/v1/routines`** — Bearer token only. `GET` returns the
caller's own routines. `POST` starts one:
```json
{ "templateId": "uuid", "name": "My Skincare Routine" }
```
Creates the routine and one `personal_shopping_request` per template
step (tagged with `routineId`/`routineStepOrder`/`routineStepName`),
reusing Module 21's entire request pipeline — each step goes through
the same quote/approve/purchase flow, and shows up in the same staff
queue, as any other request.

**`GET /api/v1/routines/:id`** — Bearer token only, restricted to the
routine's own owner via RLS.
```json
{
  "routine": { "id": "uuid", "name": "..." },
  "requests": [{ "routineStepOrder": 1, "routineStepName": "Cleanser", "status": "APPROVED", "approvedTotalBrl": 89.90 }],
  "totalLandedCostBrl": 89.90,
  "allApproved": false,
  "compatibilityIssues": [{ "stepName": "Sunscreen", "productName": "...", "issue": "Contains fragrance, which you previously asked Hanna to avoid." }]
}
```
`totalLandedCostBrl` sums each step's real, approved quotation total —
never re-estimated. `compatibilityIssues` only covers steps that
already have an identified product; steps not yet sourced are silently
skipped rather than guessed at.

### Subscription replenishment

**`GET/POST /api/v1/subscriptions`** — Bearer token only. Module 50 —
Section 31. `GET` returns the caller's own subscriptions. `POST`
starts one:
```json
{
  "productId": "uuid", "estimatedDurationDays": 60,
  "lastPurchaseDate": "2026-07-02", "autoReplenishEnabled": false
}
```
`autoReplenishEnabled` does not enable unattended charging — this
build has no saved-payment/off-session infrastructure anywhere, so a
real Stripe checkout is always required regardless of this flag. When
enabled, Hanna proactively starts the reorder request without waiting
to be asked; the customer still completes payment themselves. See the
README for why this boundary is architecturally enforced, not just a
policy choice.

### Gift concierge

**`GET/POST /api/v1/gift-requests`** — Bearer token only. Module 51 —
Section 32. `POST`:
```json
{
  "recipientName": "Ana", "occasion": "Birthday", "budgetBrl": 300.00,
  "interests": "anime figures, tea", "giftWrapping": true,
  "storyCardRequested": true, "giftReceipt": false
}
```

**`GET /api/v1/gift-requests/:id/suggestions`** — Bearer token only,
restricted to the request's own owner via RLS. Composes Module 26/34's
real AI concierge with the gift's own structured fields as context;
returns the same enriched `ConciergeSuggestion[]` shape.

**`POST /api/v1/gift-requests/:id/select`** — Bearer token only. Body
is a chosen suggestion object. Creates a real
`personal_shopping_request` through Module 21's pipeline, tagged to
this gift request, and moves the gift's status to `SOURCING`.

### Cultural explanation cards

**`GET /api/v1/products/:id/cultural-cards`** — Bearer token only.
Module 52 — Section 33. The cards attached to one specific product.

**`GET/POST /api/v1/admin/cultural-cards`** — staff only. `GET`
returns the full library. `POST`:
```json
{ "category": "OMAMORI_MEANINGS", "title": "O que é um omamori", "explanationPt": "..." }
```
`category` is one of `OMAMORI_MEANINGS`, `REGIONAL_SPECIALTIES`,
`SEASONAL_PACKAGING`, `LIMITED_EDITION_COLLABORATIONS`,
`TRADITIONAL_MATERIALS`, `PRODUCT_USAGE_CONVENTIONS`,
`JAPANESE_SIZING`, `COLLECTOR_TERMINOLOGY`, `GIFT_ETIQUETTE`.

**`POST/DELETE /api/v1/admin/products/:productId/cultural-cards/:cardId`**
— staff only. Attaches/detaches a card to/from a product.

### Delivery promise engine

**`GET /api/v1/shipments/:id/delivery-estimate`** — Bearer token only,
restricted to the shipment's own owner via RLS. Module 53 — Section
34.
```json
{
  "hasEnoughHistory": true,
  "sampleSize": 12,
  "probabilities": [
    { "probabilityPercent": 65, "estimatedDate": "2026-08-18" },
    { "probabilityPercent": 88, "estimatedDate": "2026-08-25" }
  ],
  "fallbackRangeDays": null,
  "note": "Based on 12 completed deliveries with this carrier."
}
```
`hasEnoughHistory` is `false` and `probabilities` is `null` when fewer
than 5 completed deliveries exist for the carrier — `fallbackRangeDays`
then holds the carrier's stated `estimated_days_min/max` (Module 9)
instead, explicitly labeled as a stated estimate, never presented as a
probability. See the README for exactly which pipeline stages this
build can honestly measure from real timestamps versus the source
document's fuller eight-stage breakdown.

### Delay explanation and recovery

**`GET /api/v1/delay-notices`** — Bearer token only. Module 54 —
Section 35. The caller's own notices.

**`POST /api/v1/delay-notices`** — Bearer token, staff only.
```json
{
  "customerId": "uuid", "referenceType": "SHOPPING_REQUEST", "referenceId": "uuid",
  "stage": "Seller shipping", "reason": "The Japanese seller has not shipped within the expected four-day window.",
  "whoCurrentlyControls": "The Japanese seller", "whatHannaHasDone": "Hanna contacted the seller today.",
  "whatActionIsAvailable": "You may continue waiting until July 23 or request cancellation review.",
  "newEstimatedDate": "2026-07-23", "compensationMayApply": false
}
```

**`POST /api/v1/delay-notices/:id/resolve`** — Bearer token, staff
only.

**`GET /api/v1/staff/overdue-items`** — Bearer token, staff only. Real
candidates from real date comparisons (Module 21's
`expected_purchase_date`, `packages.expected_arrival_date`) — a review
queue, not itself a customer notification. Staff decide whether each
one genuinely warrants a delay notice.

### Customer-controlled notifications

**`GET /api/v1/notification-preferences`** — Bearer token only. Module
55 — Section 36. Returns only the rows the customer has explicitly
set; an event with no row uses the opt-out default (email/WhatsApp on,
SMS off, dashboard-only off).

**`PATCH /api/v1/notification-preferences`** — Bearer token only.
```json
{ "eventType": "INSPECTION_COMPLETED", "emailEnabled": false }
```
`eventType` is one of `PURCHASE_COMPLETED`, `SELLER_SHIPPED`,
`PACKAGE_ARRIVED`, `INSPECTION_COMPLETED`, `PROBLEM_DETECTED`,
`FREE_STORAGE_DEADLINE_APPROACHING`,
`CONSOLIDATION_RECOMMENDATION_READY`, `SHIPPING_QUOTATION_READY`,
`EXCHANGE_RATE_TARGET_REACHED`, `CUSTOMS_UPDATE`, `DELIVERY_ATTEMPT`,
`PRICE_DROP`, `RESTOCK`, `AUCTION_ENDING`, `REFUND_ISSUED`. Only two
of this codebase's eight real notification call sites are actually
gated by these preferences as of this module — see the README for the
complete, honest accounting of which ones and why the rest aren't yet.

### WhatsApp concierge

**`GET /api/webhooks/whatsapp`** — no auth (public webhook). Module 56
— Section 37. Meta's verification handshake — responds with
`hub.challenge` only when `hub.verify_token` matches
`WHATSAPP_WEBHOOK_VERIFY_TOKEN`.

**`POST /api/webhooks/whatsapp`** — no auth, but only meaningfully
callable by Meta's real Cloud API. Receives inbound messages, matches
the sender's phone to a Hanna account, logs the conversation, and
replies via basic keyword routing (composing Module 26's concierge for
open text and Module 47's image identification when media is
available). Never tested against a real payload — no live WhatsApp
Business account was available in this environment. See the README
for exactly what is and isn't verified.

There's no customer-facing REST endpoint for this — conversation
history is read directly from `whatsapp_messages` via RLS on both
`/customer/whatsapp-messages` and `/warehouse/whatsapp-messages`.

### Human handoff with full context

**`GET/POST /api/v1/staff/handoffs`** — staff only. Module 57 —
Section 38. `GET` returns every non-resolved handoff. `POST`:
```json
{
  "customerId": "uuid", "triggerSource": "MANUAL",
  "detectedIssue": "Customer called about a damaged item",
  "customerPreferredResolution": "Wants a replacement, not a refund"
}
```
`triggerSource` is one of `WHATSAPP`, `MANUAL`, `CLAIM`, `DELAY`.

**`GET /api/v1/staff/handoffs/:id/context`** — staff only. The full
assembled context: customer info, order history, current packages,
previous WhatsApp messages, upcoming deadlines, and simple rule-based
suggested actions — everything composed live from real data, nothing
snapshotted or fabricated.

**`POST /api/v1/staff/handoffs/:id/resolve`** — staff only.

### Customer protection tiers

**`GET /api/v1/protection-tiers`** — Bearer token only. Module 58 —
Section 39. All four tiers with their included features.

**`GET /api/v1/packages/:id/protection`** — Bearer token only. The
package's current tier selection, if any.

**`POST /api/v1/packages/:id/protection`** — Bearer token only.
```json
{ "tierKey": "COLLECTOR" }
```
`tierKey` is one of `BASIC`, `PURCHASE`, `FULL`, `COLLECTOR`. Real
composition: sets the package's linked Module 24 inspection tier via
the same RPC the existing inspection-request flow uses — the only
part of a tier that's automatically applied elsewhere; suggested
packaging/insurance/priority-claims stay informational.

### Unboxing evidence

**`POST /api/v1/staff/packages/:id/unboxing-evidence`** — staff only.
Module 59 — Section 40. `{ "inspectionId": "uuid" }` (optional).
Starts a new record.

**`GET /api/v1/staff/unboxing-evidence/:recordId/items`**,
**`POST /api/v1/staff/unboxing-evidence/:recordId/items`** — staff
only.
```json
{ "evidenceType": "VISIBLE_DAMAGE", "mediaUrl": "https://...", "notes": "Small dent on the corner" }
```
`evidenceType` is one of `PACKAGE_CONDITION_BEFORE_OPENING`,
`SHIPPING_LABEL`, `CONTINUOUS_OPENING_VIDEO`, `CONTENTS`,
`SERIAL_NUMBERS`, `VISIBLE_DAMAGE`, `ACCESSORIES`, `PACKING_SLIP`.
`POST` upserts — calling again for the same type on the same record
updates it (there's a real unique constraint per record/type).

**`GET /api/v1/packages/:id/unboxing-evidence`** — Bearer token only,
restricted to the package's own owner via RLS.

### Discovery & shopping features

**`GET/POST /api/v1/wishlist`**,
**`DELETE /api/v1/wishlist/:id`** — Bearer token only. Module 29.
```json
{
  "externalName": "Nintendo Switch OLED",
  "externalUrl": "https://...",
  "targetPriceJpy": 25000,
  "notifyOnRestock": true,
  "notifyOnPriceDrop": true
}
```
`notifyOnRestock`/`notifyOnPriceDrop` are stored, not automated yet —
see the README.

**`GET /api/v1/collections`** — Bearer token only. Every published
collection.

**`GET /api/v1/collections/:slug`** — Bearer token only. A collection
with its items.

**`GET /api/v1/trending?days=30&limit=10`** — Bearer token only.
Computed from real internal package data, not an external feed — see
the README.

**`GET/POST /api/v1/admin/collections`**,
**`PATCH /api/v1/admin/collections/:id`** — `GET` staff, `POST`/`PATCH`
ADMIN only (RLS-enforced).

**`POST /api/v1/admin/collections/:id/items`**,
**`DELETE /api/v1/admin/collections/:id/items/:itemId`** — ADMIN only.

**`GET/POST /api/v1/collections/mine`** — Bearer token only. Module 65
— Section 46. `GET` returns the caller's own creator collections.
`POST`:
```json
{ "title": "My favorite Japanese sunscreens", "slug": "...", "description": "...", "isPublished": true }
```
Any authenticated user can create their own public collection — no
ADMIN required, unlike `/admin/collections` above. `creator_commission_rate`
can never be set through this endpoint, even if passed — a database
trigger silently enforces that only an admin session can ever change
it, verified live against a real attempted 90% self-set rate.

**`PATCH /api/v1/admin/collections/:id/commission-rate`** — ADMIN
only.
```json
{ "rate": 0.05 }
```
Once set, a follower's purchase referred through this collection
(carrying `referring_collection_id` on their
`personal_shopping_request`) automatically credits the creator's
Hanna Wallet (Module 43) via `REFERRAL_REWARD` when their quotation is
approved — real money, computed and verified against actual test
data, not an estimate.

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

**`GET/POST /api/v1/admin/landed-cost-rules`**,
**`PATCH/DELETE /api/v1/admin/landed-cost-rules/:id`** — Module 23's
versioned Brazil import tax rules, extended in Module 76 (Section 57)
with `carrierType` (optional — narrows a rule to one carrier, `null`
applies to all, matching `destinationState`'s existing wildcard
pattern), `currencyRateBasis`, and `customsValueBasis` — the
methodology a rule assumes (e.g. "PTAX average" or "product value
only, FOB"), not the live numeric exchange rate (which is fetched
separately and changes constantly). The seed rule is a placeholder
(`needsVerification: true`) — see the README before treating any rule
here as confirmed current tax law.

**`GET/POST /api/v1/admin/prohibited-items`**,
**`PATCH/DELETE /api/v1/admin/prohibited-items/:id`** — the
per-destination compliance rules checked during customs declaration
generation.

**`GET/POST /api/v1/admin/carrier-restrictions`**,
**`DELETE /api/v1/admin/carrier-restrictions/:id`** — Module 27's
per-carrier hazard restrictions. `POST` upserts on
`(carrier, hazardCategory)`. Seed rows are unverified placeholders
(`needsVerification: true`) — same caveat as landed-cost rules. No
`PATCH` — re-`POST` with the same carrier/category to update in place.
```json
{
  "carrier": "DHL",
  "hazardCategory": "BATTERY",
  "restrictionLevel": "RESTRICTED",
  "requiresDocumentation": true,
  "notes": "Requires a UN3481 declaration"
}
```

### Seller risk intelligence

Everything here requires a staff Bearer token — this is an internal
research tool, not customer-facing. Customers see a summary only
through their own linked personal-shopping request, not through these
endpoints.

**`GET /api/v1/staff/seller-risk?q=store-name`** — search Hanna's
internal seller-risk records, Module 25.

**`POST /api/v1/staff/seller-risk`** — upserts on
`(marketplace, sellerIdentifier)`; re-assessing a previously-researched
seller updates the existing record.
```json
{
  "marketplace": "Mercari",
  "sellerIdentifier": "store-name-or-url",
  "sellerRating": "4.8 (320 reviews)",
  "transactionCount": 320,
  "negativeReviewPatterns": false,
  "suspiciousWording": false,
  "stockPhotoUsage": false,
  "priceBelowMarket": false,
  "returnsAvailable": true,
  "estimatedCounterfeitRisk": "LOW",
  "hannaRecommendation": "MEDIUM",
  "notes": "The seller is well rated, but the listing does not confirm whether the product powers on."
}
```

**`GET /api/v1/staff/seller-risk/:id`** — fetch one assessment.

**`POST /api/v1/staff/shopping-requests/:id/link-seller-risk`** —
links an assessment to a specific request, which is what makes it
visible to that request's customer.
```json
{ "assessmentId": "uuid" }
```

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
