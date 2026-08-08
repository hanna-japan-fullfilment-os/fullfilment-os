import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface WebhookEvent {
  event: "shipment.tracking_issued";
  shipmentId: string;
  trackingNumber: string;
  carrier: string;
}

/**
 * Notifies every partner whose API key created at least one package
 * that ended up in this shipment, once that shipment gets a tracking
 * number. Finds partners by walking shipment -> consolidation job ->
 * packages -> created_via_api_key_id (Module 18), so a shipment
 * combining packages from multiple sources correctly notifies every
 * distinct partner involved, not just one.
 *
 * IMPORTANT — this makes a real outbound HTTP call to a URL the
 * partner controls, which could not be tested against a real endpoint
 * in the environment this was built in (no partner webhook receiver
 * exists to test against, and this sandbox's own network couldn't
 * reach an external URL to verify one either — see the README for the
 * broader note on what couldn't be live-tested this session). The
 * logic — payload shape, signature, finding the right partners — is
 * real and not a stub, but "a partner's server actually receives and
 * can verify this" has not been confirmed end-to-end. Test with a real
 * webhook receiver (e.g. https://webhook.site during development)
 * before relying on this for a real partner integration.
 *
 * A failed webhook delivery never blocks or fails the caller — this is
 * fire-and-forget, same posture as the customer notification emails.
 */
export async function notifyPartnerWebhooks(supabase: SupabaseClient, shipmentId: string): Promise<void> {
  const { data: shipment } = await supabase
    .from("shipments")
    .select("consolidation_job_id, tracking_number, carrier")
    .eq("id", shipmentId)
    .single();

  if (!shipment?.tracking_number) return;

  const { data: jobPackages } = await supabase
    .from("consolidation_job_packages")
    .select("packages(created_via_api_key_id)")
    .eq("job_id", shipment.consolidation_job_id);

  const apiKeyIds = new Set(
    (jobPackages ?? [])
      .map((row) => {
        const pkg = Array.isArray(row.packages) ? row.packages[0] : row.packages;
        return pkg?.created_via_api_key_id as string | null | undefined;
      })
      .filter((id): id is string => Boolean(id))
  );

  if (apiKeyIds.size === 0) return;

  const { data: apiKeys } = await supabase
    .from("api_keys")
    .select("id, webhook_url, webhook_secret")
    .in("id", Array.from(apiKeyIds))
    .not("webhook_url", "is", null);

  const payload: WebhookEvent = {
    event: "shipment.tracking_issued",
    shipmentId,
    trackingNumber: shipment.tracking_number,
    carrier: shipment.carrier,
  };
  const body = JSON.stringify(payload);

  await Promise.allSettled(
    (apiKeys ?? []).map(async (key) => {
      if (!key.webhook_url) return;

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (key.webhook_secret) {
        headers["X-Hanna-Signature"] = createHmac("sha256", key.webhook_secret).update(body).digest("hex");
      }

      try {
        await fetch(key.webhook_url, { method: "POST", headers, body });
      } catch (err) {
        console.error(`Webhook delivery failed for api_key ${key.id}:`, err);
      }
    })
  );
}
