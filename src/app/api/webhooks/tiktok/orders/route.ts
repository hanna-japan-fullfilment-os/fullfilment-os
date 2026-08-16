import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { verifyTikTokWebhookSignature, type TikTokOrderWebhookPayload } from "@/lib/tiktok";
import { findOrCreateCustomerProfile } from "@/lib/customer-provisioning";

/**
 * POST /api/webhooks/tiktok/orders
 *
 * SEE src/lib/tiktok.ts FIRST — this integration has meaningfully
 * lower confidence than the Shopify/Stripe webhooks in this codebase,
 * since no real TikTok Shop developer account or sample payload was
 * available to verify the signature scheme or payload shape against.
 * The account-provisioning and package-creation logic below reuses the
 * exact same proven pattern as the Shopify webhook
 * (src/app/api/webhooks/shopify/orders-create/route.ts) — that part is
 * solid. What's unverified is specifically the TikTok-side signature
 * format and field names feeding into it.
 *
 * Requires TIKTOK_SHOP_APP_SECRET. Get a real sample webhook payload
 * from TikTok Shop's developer portal and test against it before
 * routing real orders through this.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-tts-signature");

  if (!verifyTikTokWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody) as TikTokOrderWebhookPayload;
  const supabase = createServiceRoleClient();

  if (!payload.buyer_email) {
    // Unlike Shopify, TikTok Shop doesn't always expose the buyer's
    // email to sellers by default (platform-dependent, another thing
    // to confirm against a real account) — without it, there's no way
    // to match or provision a Hanna Japan account.
    return NextResponse.json({ ok: true, error: "No buyer email on order — cannot match a customer account" });
  }

  const provisioned = await findOrCreateCustomerProfile(supabase, payload.buyer_email, payload.recipient_name);

  if (!provisioned.profileId) {
    return NextResponse.json({ ok: true, error: provisioned.error ?? "Could not find or create customer account" });
  }

  for (const item of payload.line_items) {
    let matchedProduct: {
      id: string;
      weight_g: number | null;
      length_cm: number | null;
      width_cm: number | null;
      height_cm: number | null;
    } | null = null;

    if (item.sku_id) {
      const { data } = await supabase
        .from("products")
        .select("id, weight_g, length_cm, width_cm, height_cm")
        .eq("sku", item.sku_id)
        .maybeSingle();
      matchedProduct = data;
    }

    await supabase.from("packages").upsert(
      {
        customer_id: provisioned.profileId,
        merchant: process.env.HANNA_TIKTOK_SHOP_NAME || "TikTok Shop order",
        description: `${item.product_name}${item.quantity > 1 ? ` × ${item.quantity}` : ""}`,
        status: "EXPECTED",
        source: "TIKTOK",
        tiktok_order_id: payload.order_id,
        tiktok_line_item_id: item.id,
        product_id: matchedProduct?.id ?? null,
        weight_g: matchedProduct?.weight_g ?? null,
        length_cm: matchedProduct?.length_cm ?? null,
        width_cm: matchedProduct?.width_cm ?? null,
        height_cm: matchedProduct?.height_cm ?? null,
      },
      { onConflict: "tiktok_line_item_id" }
    );
  }

  return NextResponse.json({
    ok: true,
    packagesCreated: payload.line_items.length,
    accountCreated: provisioned.created,
  });
}
