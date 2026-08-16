import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { verifyStripeWebhookSignature } from "@/lib/payments";
import { sendQuotationApprovedEmail } from "@/lib/services/personal-shopping";

/**
 * POST /api/webhooks/stripe
 *
 * Configure this URL in the Stripe Dashboard → Developers → Webhooks,
 * subscribed to at least "checkout.session.completed". Requires
 * STRIPE_WEBHOOK_SECRET.
 *
 * This is the ONLY place in the codebase that should ever call
 * mark_shipment_paid for a real (non-mocked) payment — see
 * src/lib/payments.ts and src/lib/services/shipments.ts for why. The
 * signature check below is what makes that safe: it proves this
 * request genuinely came from Stripe, not from anyone who discovered
 * the URL and POSTed a fake "completed" payload to it.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 401 });
  }

  const event = verifyStripeWebhookSignature(rawBody, signature);
  if (!event) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const shipmentId = session.metadata?.shipmentId;
    const quotationId = session.metadata?.quotationId;
    const groupBuyParticipantId = session.metadata?.groupBuyParticipantId;
    const marketplacePurchaseId = session.metadata?.marketplacePurchaseId;
    const storeVisitRequestId = session.metadata?.storeVisitRequestId;
    const limitedReleaseEntryId = session.metadata?.limitedReleaseEntryId;
    const serviceRequestId = session.metadata?.serviceRequestId;

    const supabase = createServiceRoleClient();

    if (shipmentId) {
      const { error } = await supabase.rpc("mark_shipment_paid", {
        p_shipment_id: shipmentId,
        p_payment_reference: session.id,
      });
      if (error) {
        console.error(`mark_shipment_paid failed for shipment ${shipmentId}:`, error.message);
      }
    } else if (quotationId) {
      // Module 21: personal shopping quotation approval — same
      // security property as shipment payment, this is the only place
      // a quotation ever gets marked approved for a real payment.
      const { error } = await supabase.rpc("mark_quotation_approved", {
        p_quotation_id: quotationId,
        p_payment_reference: session.id,
      });
      if (error) {
        console.error(`mark_quotation_approved failed for quotation ${quotationId}:`, error.message);
      } else {
        await sendQuotationApprovedEmail(supabase, quotationId);
      }
    } else if (groupBuyParticipantId) {
      // Module 45: community group buy participation — same security
      // property as the two branches above, this is the only place a
      // group buy participant ever gets marked paid for a real payment.
      const { error } = await supabase.rpc("mark_group_buy_participant_paid", {
        p_participant_id: groupBuyParticipantId,
        p_payment_reference: session.id,
      });
      if (error) {
        console.error(`mark_group_buy_participant_paid failed for participant ${groupBuyParticipantId}:`, error.message);
      }
    } else if (marketplacePurchaseId) {
      // Module 63: Hanna internal marketplace. Same security property
      // as the branches above — this is the only place a marketplace
      // purchase ever completes and package ownership ever reassigns
      // from seller to buyer for a real payment.
      const { error } = await supabase.rpc("complete_marketplace_purchase", {
        p_purchase_id: marketplacePurchaseId,
        p_payment_id: session.id,
      });
      if (error) {
        console.error(`complete_marketplace_purchase failed for purchase ${marketplacePurchaseId}:`, error.message);
      }
    } else if (storeVisitRequestId) {
      // Module 68: Store-in-Japan Concierge. Marks the request
      // PURCHASED after real payment — deliberately does not create
      // or link a package here (see the migration's comment on
      // complete_store_visit_purchase for why).
      const { error } = await supabase.rpc("complete_store_visit_purchase", {
        p_request_id: storeVisitRequestId,
        p_payment_id: session.id,
      });
      if (error) {
        console.error(`complete_store_visit_purchase failed for request ${storeVisitRequestId}:`, error.message);
      }
    } else if (limitedReleaseEntryId) {
      // Module 69: Limited-Release Command Center. Real payment on
      // entry, real refund on loss (see the drawing function).
      const { error } = await supabase.rpc("confirm_limited_release_entry", {
        p_entry_id: limitedReleaseEntryId,
        p_payment_id: session.id,
      });
      if (error) {
        console.error(`confirm_limited_release_entry failed for entry ${limitedReleaseEntryId}:`, error.message);
      }
    } else if (serviceRequestId) {
      // Module 81: Service Marketplace. Moves the package to the real
      // OUT_FOR_SERVICE status — see the migration's own comment.
      const { error } = await supabase.rpc("confirm_service_payment", {
        p_request_id: serviceRequestId,
        p_payment_id: session.id,
      });
      if (error) {
        console.error(`confirm_service_payment failed for request ${serviceRequestId}:`, error.message);
      }
    } else {
      console.error("Stripe checkout.session.completed with no shipmentId, quotationId, groupBuyParticipantId, marketplacePurchaseId, storeVisitRequestId, limitedReleaseEntryId, or serviceRequestId in metadata:", session.id);
    }
  }

  return NextResponse.json({ received: true });
}
