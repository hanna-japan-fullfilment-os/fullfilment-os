import type { SupabaseClient } from "@supabase/supabase-js";

export interface TimelineEvent {
  label: string;
  timestamp: string;
  detail: string | null;
}

/**
 * Section 68's "order details and timeline" — the one genuine gap
 * found while auditing the document's 15 recommended screens against
 * what already exists. This system has no single "order" entity (a
 * purchase is a real chain of separately-linked records — request,
 * quotation, package, consolidation job, shipment), so this composes
 * a real chronological view from that existing chain rather than
 * inventing a new unified table. Pure read composition — no schema
 * changes, nothing written.
 */
export async function getOrderTimeline(supabase: SupabaseClient, requestId: string): Promise<TimelineEvent[]> {
  const events: TimelineEvent[] = [];

  const { data: request } = await supabase.from("personal_shopping_requests").select("created_at, description").eq("id", requestId).single();
  if (!request) return events;

  events.push({ label: "Request submitted", timestamp: request.created_at, detail: request.description });

  const { data: quotations } = await supabase
    .from("quotations")
    .select("created_at, approved_at, quotation_type, estimated_total_brl")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });

  for (const q of quotations ?? []) {
    events.push({
      label: "Quotation sent",
      timestamp: q.created_at,
      detail: `${q.quotation_type === "PROTECTED" ? "Protected" : "Estimated"} quotation — R$${q.estimated_total_brl}`,
    });
    if (q.approved_at) {
      events.push({ label: "Quotation approved & paid", timestamp: q.approved_at, detail: null });
    }
  }

  const { data: packages } = await supabase
    .from("packages")
    .select("id, created_at, merchant, status")
    .eq("personal_shopping_request_id", requestId);

  for (const pkg of packages ?? []) {
    events.push({ label: "Package arrived at warehouse", timestamp: pkg.created_at, detail: pkg.merchant });

    const { data: inspections } = await supabase
      .from("package_inspections")
      .select("performed_at, tier, overall_result")
      .eq("package_id", pkg.id);

    for (const insp of inspections ?? []) {
      events.push({ label: "Inspection completed", timestamp: insp.performed_at, detail: `${insp.tier.replace(/_/g, " ")} — ${insp.overall_result}` });
    }

    const { data: jobPackages } = await supabase
      .from("consolidation_job_packages")
      .select("consolidation_jobs(packed_at, shipments(shipped_at, delivered_at, carrier, tracking_number))")
      .eq("package_id", pkg.id)
      .returns<{ consolidation_jobs: { packed_at: string | null; shipments: { shipped_at: string | null; delivered_at: string | null; carrier: string; tracking_number: string | null }[] } | null }[]>();

    for (const jp of jobPackages ?? []) {
      if (jp.consolidation_jobs?.packed_at) {
        events.push({ label: "Packed for shipping", timestamp: jp.consolidation_jobs.packed_at, detail: null });
      }
      for (const shipment of jp.consolidation_jobs?.shipments ?? []) {
        if (shipment.shipped_at) {
          events.push({ label: "Shipment departed", timestamp: shipment.shipped_at, detail: `${shipment.carrier.replace(/_/g, " ")}${shipment.tracking_number ? ` — ${shipment.tracking_number}` : ""}` });
        }
        if (shipment.delivered_at) {
          events.push({ label: "Delivered", timestamp: shipment.delivered_at, detail: null });
        }
      }
    }
  }

  return events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
