import type { SupabaseClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import { createJapanPostShipment } from "@/lib/japan-post";
import { generateShippingLabel, generatePackingSlip } from "@/lib/labels";
import { getDefaultWarehouseFacility } from "@/lib/warehouse-address";
import { sendShipmentNotification } from "./notifications";
import { notifyPartnerWebhooks } from "./webhooks";
import { pushTrackingToShopifyOrders } from "./shopify-fulfillment";
import type { CustomsDeclaration, Profile, Shipment } from "@/lib/types";

/**
 * The highest-stakes function in this codebase — a real Japan Post API
 * call here creates a physical, non-cancellable label (see
 * src/lib/japan-post.ts, currently stubbed pending sandbox
 * credentials). Every precondition below is enforced again here even
 * though mark_label_created also checks some of them at the database
 * level, because the PDF generation and storage upload happen in this
 * function before that RPC call — failing fast here avoids generating
 * documents for a shipment that was never going to be allowed to
 * transition anyway.
 */
export async function createShippingLabel(
  supabase: SupabaseClient,
  shipmentId: string
): Promise<{ error: string | null }> {
  const { data: shipment } = await supabase
    .from("shipments")
    .select("*, profiles(*)")
    .eq("id", shipmentId)
    .single<Shipment & { profiles: Profile | null }>();

  if (!shipment) return { error: "Shipment not found" };
  if (shipment.status !== "PAID") {
    return { error: `Shipment must be PAID before creating a label — it is ${shipment.status}` };
  }

  const profile = shipment.profiles;
  if (!profile?.address_line1 || !profile?.city || !profile?.postal_code || !profile?.country) {
    return {
      error: "This customer's shipping address is incomplete — ask them to fill it in on their Profile page first.",
    };
  }

  const { data: declaration } = await supabase
    .from("customs_declarations")
    .select("*")
    .eq("shipment_id", shipmentId)
    .maybeSingle<CustomsDeclaration>();

  if (!declaration) {
    return { error: "Generate a customs declaration for this shipment before creating a label." };
  }
  if (declaration.needs_manual_review) {
    return { error: "The customs declaration still needs manual review — resolve that before creating a label." };
  }

  const { data: boxes } = await supabase
    .from("shipment_boxes")
    .select("sequence, actual_weight_kg")
    .eq("shipment_id", shipmentId)
    .order("sequence");

  // Module 20: multi-box shipments. Falls back to a single implicit
  // box using the shipment's own total weight if shipment_boxes is
  // somehow empty (shouldn't happen for anything created through
  // create_shipment_draft after migration 0034, but degrading to one
  // label rather than zero is the safer failure mode).
  const boxWeights = boxes && boxes.length > 0 ? boxes.map((b) => b.actual_weight_kg * 1000) : [shipment.weight_g];

  const addressLines = [profile.address_line1, `${profile.city} ${profile.postal_code}`, profile.country];
  const facility = await getDefaultWarehouseFacility(supabase);
  const contentsDescription =
    declaration.line_items
      .map((item) => item.description || item.merchant)
      .filter(Boolean)
      .join(", ") || "Consolidated packages";

  const jpResult = await createJapanPostShipment({
    recipientName: profile.full_name,
    addressLines,
    weightG: shipment.weight_g,
    contentsDescription,
    declaredValueJpy: declaration.total_value_jpy,
    serviceLevel: shipment.service_level,
  });

  if (!jpResult.ok) {
    return { error: jpResult.error ?? "Japan Post shipment creation failed" };
  }

  // One label PAGE per physical box, merged into a single PDF — a
  // multi-box shipment needs one physical label per box, not one for
  // the whole shipment, but storing/tracking N separate files per
  // shipment is more bookkeeping than it's worth. A multi-page PDF
  // prints as N separate label sheets on any real printer/print queue.
  const labelPageBytesList = await Promise.all(
    boxWeights.map((boxWeightG, i) =>
      generateShippingLabel({
        trackingNumber: jpResult.trackingNumber,
        carrier: shipment.carrier,
        serviceLevel: shipment.service_level,
        recipientName: profile.full_name,
        addressLines,
        weightG: boxWeightG,
        isMocked: jpResult.mocked,
        facility,
        boxNumber: i + 1,
        boxCount: boxWeights.length,
      })
    )
  );

  const mergedLabelDoc = await PDFDocument.create();
  for (const pageBytes of labelPageBytesList) {
    const pageDoc = await PDFDocument.load(pageBytes);
    const [copiedPage] = await mergedLabelDoc.copyPages(pageDoc, [0]);
    mergedLabelDoc.addPage(copiedPage);
  }
  const labelBytes = await mergedLabelDoc.save();

  const packingSlipBytes = await generatePackingSlip({
    trackingNumber: jpResult.trackingNumber,
    recipientName: profile.full_name,
    lineItems: declaration.line_items,
    totalValueJpy: declaration.total_value_jpy,
    weightG: shipment.weight_g,
  });

  const labelPath = `${shipmentId}/label.pdf`;
  const packingSlipPath = `${shipmentId}/packing-slip.pdf`;

  const [labelUpload, slipUpload] = await Promise.all([
    supabase.storage
      .from("shipping-documents")
      .upload(labelPath, labelBytes, { contentType: "application/pdf", upsert: true }),
    supabase.storage
      .from("shipping-documents")
      .upload(packingSlipPath, packingSlipBytes, { contentType: "application/pdf", upsert: true }),
  ]);

  if (labelUpload.error) return { error: labelUpload.error.message };
  if (slipUpload.error) return { error: slipUpload.error.message };

  const { error } = await supabase.rpc("mark_label_created", {
    p_shipment_id: shipmentId,
    p_tracking_number: jpResult.trackingNumber,
    p_label_url: labelPath,
    p_packing_slip_url: packingSlipPath,
    p_japan_post_shipment_id: jpResult.japanPostShipmentId,
    p_api_status: jpResult.mocked ? "MOCKED" : "CREATED",
  });

  if (error) return { error: error.message };

  // Notification trigger (Module 14): "Shipment created (tracking
  // number issued) -> email". Best-effort — a failed notification
  // shouldn't undo a label that was already successfully created.
  await sendShipmentNotification(supabase, shipmentId, "TRACKING_ISSUED");

  // Module 18: if any package in this shipment came from a partner
  // integration with a webhook configured, let them know too — same
  // best-effort posture, never blocks or fails the label creation.
  await notifyPartnerWebhooks(supabase, shipmentId);

  // Module 16/18: push the tracking number back onto every Shopify
  // order this shipment fulfills, if any — same best-effort posture.
  await pushTrackingToShopifyOrders(supabase, shipmentId);

  return { error: null };
}

/**
 * label_url/packing_slip_url store a storage object PATH, not a public
 * URL (the bucket is private — see migration 0013). This fetches a
 * short-lived signed URL for actual download/printing.
 */
export async function getSignedDocumentUrl(supabase: SupabaseClient, path: string): Promise<string | null> {
  const { data } = await supabase.storage.from("shipping-documents").createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}
