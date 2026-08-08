import type { SupabaseClient } from "@supabase/supabase-js";
import type { PrintDocumentType, PrintJob } from "@/lib/types";

export async function enqueuePrintJob(
  supabase: SupabaseClient,
  userId: string,
  shipmentId: string,
  documentType: PrintDocumentType
): Promise<{ error: string | null }> {
  const { data: shipment } = await supabase
    .from("shipments")
    .select("label_url, packing_slip_url")
    .eq("id", shipmentId)
    .single();

  if (!shipment) return { error: "Shipment not found" };

  const documentPath = documentType === "LABEL" ? shipment.label_url : shipment.packing_slip_url;
  if (!documentPath) {
    return { error: `No ${documentType === "LABEL" ? "label" : "packing slip"} exists for this shipment yet` };
  }

  const { error } = await supabase.from("print_jobs").insert({
    shipment_id: shipmentId,
    document_type: documentType,
    document_path: documentPath,
    created_by: userId,
  });

  return { error: error?.message ?? null };
}

export async function getPrintJobsForShipment(supabase: SupabaseClient, shipmentId: string): Promise<PrintJob[]> {
  const { data } = await supabase
    .from("print_jobs")
    .select("*")
    .eq("shipment_id", shipmentId)
    .order("created_at", { ascending: false })
    .returns<PrintJob[]>();

  return data ?? [];
}
