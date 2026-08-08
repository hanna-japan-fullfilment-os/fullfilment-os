import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { verifyShopifyWebhook, extractCpfFromOrder, type ShopifyOrderWebhookPayload } from "@/lib/shopify";
import { findOrCreateCustomerProfile } from "@/lib/customer-provisioning";

/**
 * POST /api/webhooks/shopify/orders-create
 *
 * Configure this URL in Shopify Admin → Settings → Notifications →
 * Webhooks, subscribed to "Order creation" (or via the Admin API /
 * shopify.app.toml if using an app). Requires SHOPIFY_WEBHOOK_SECRET.
 *
 * If no Hanna Japan account exists for the order's email yet, one is
 * created automatically via findOrCreateCustomerProfile — see that
 * file's comment for exactly how (Supabase's admin invite API, not a
 * fabricated password).
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const hmacHeader = request.headers.get("x-shopify-hmac-sha256");

  if (!verifyShopifyWebhook(rawBody, hmacHeader)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody) as ShopifyOrderWebhookPayload;
  const supabase = createServiceRoleClient();

  const orderId = String(payload.id);

  // Idempotency: Shopify retries on anything but a 200. If we've
  // already fully processed this order, just acknowledge again.
  const { data: existingEvent } = await supabase
    .from("shopify_webhook_events")
    .select("id, status")
    .eq("topic", "orders/create")
    .eq("shopify_order_id", orderId)
    .maybeSingle();

  if (existingEvent?.status === "PROCESSED") {
    return NextResponse.json({ ok: true, alreadyProcessed: true });
  }

  const eventId =
    existingEvent?.id ??
    (
      await supabase
        .from("shopify_webhook_events")
        .insert({ topic: "orders/create", shopify_order_id: orderId, payload, status: "RECEIVED" })
        .select("id")
        .single()
    ).data?.id;

  const email = payload.customer?.email ?? payload.email;
  if (!email) {
    await supabase
      .from("shopify_webhook_events")
      .update({ status: "FAILED", error: "Order has no customer email" })
      .eq("id", eventId);
    return NextResponse.json({ ok: true, error: "No email on order" });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, cpf")
    .eq("email", email)
    .maybeSingle();

  let profileId: string;
  let existingCpf: string | null = null;
  let accountCreated = false;

  if (profile) {
    profileId = profile.id;
    existingCpf = profile.cpf;
  } else {
    const fullName = payload.customer
      ? [payload.customer.first_name, payload.customer.last_name].filter(Boolean).join(" ")
      : undefined;

    const provisioned = await findOrCreateCustomerProfile(supabase, email, fullName);

    if (!provisioned.profileId) {
      await supabase
        .from("shopify_webhook_events")
        .update({ status: "FAILED", error: provisioned.error ?? "Could not create account" })
        .eq("id", eventId);
      return NextResponse.json({ ok: true, error: provisioned.error });
    }

    profileId = provisioned.profileId;
    accountCreated = provisioned.created;
  }

  // Backfill CPF from the order if the profile doesn't have one yet —
  // never overwrite an existing value with something from an order.
  const cpf = extractCpfFromOrder(payload);
  if (cpf && !existingCpf) {
    await supabase.from("profiles").update({ cpf }).eq("id", profileId);
  }

  // One package per line item, matched to the internal product catalog
  // by Shopify variant ID where possible (fills weight/dimensions/HS
  // code automatically — see Module 8). Upsert on the unique
  // shopify_line_item_id index keeps retried webhooks from creating
  // duplicates.
  for (const item of payload.line_items) {
    let matchedProduct: { id: string; weight_g: number | null; length_cm: number | null; width_cm: number | null; height_cm: number | null } | null = null;

    if (item.variant_id) {
      const { data } = await supabase
        .from("products")
        .select("id, weight_g, length_cm, width_cm, height_cm")
        .eq("shopify_variant_id", String(item.variant_id))
        .maybeSingle();
      matchedProduct = data;
    }

    await supabase
      .from("packages")
      .upsert(
        {
          customer_id: profileId,
          merchant: process.env.HANNA_SHOPIFY_SHOP_NAME || "Shopify order",
          description: `${item.title}${item.quantity > 1 ? ` × ${item.quantity}` : ""}`,
          status: "EXPECTED",
          source: "SHOPIFY",
          shopify_order_id: orderId,
          shopify_line_item_id: String(item.id),
          product_id: matchedProduct?.id ?? null,
          weight_g: matchedProduct?.weight_g ?? null,
          length_cm: matchedProduct?.length_cm ?? null,
          width_cm: matchedProduct?.width_cm ?? null,
          height_cm: matchedProduct?.height_cm ?? null,
        },
        { onConflict: "shopify_line_item_id" }
      );
  }

  await supabase
    .from("shopify_webhook_events")
    .update({ status: "PROCESSED", processed_at: new Date().toISOString() })
    .eq("id", eventId);

  return NextResponse.json({ ok: true, packagesCreated: payload.line_items.length, accountCreated });
}
