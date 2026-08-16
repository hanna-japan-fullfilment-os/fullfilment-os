import type { SupabaseClient } from "@supabase/supabase-js";
import { sendWhatsAppReply } from "@/lib/whatsapp";
import { askConcierge } from "@/lib/concierge";
import { identifyProductFromImage } from "@/lib/image-identification";
import { createHandoff } from "./human-handoff";

export interface InboundWhatsAppMessage {
  fromPhoneNumber: string;
  messageType: "TEXT" | "IMAGE" | "DOCUMENT" | "LOCATION" | "OTHER";
  text?: string;
  mediaUrl?: string;
  mediaBase64?: string;
  mediaMimeType?: string;
  whatsappMessageId?: string;
}

/**
 * Section 37's WhatsApp concierge. "The conversation should
 * synchronize with the main Hanna platform" — every inbound message
 * is logged to whatsapp_messages regardless of how (or whether) it
 * gets a reply, so nothing said on WhatsApp disappears from the
 * customer's real history.
 *
 * Routing is deliberately basic keyword matching, not sophisticated
 * intent detection — building a robust conversational AI router is a
 * much larger scope than this module attempts. Where a real engine
 * already exists, this composes it directly (Module 26's concierge
 * for open-ended text, Module 47's image identification for photos)
 * rather than re-deriving search or vision logic. Anything the
 * keyword matching doesn't confidently handle is flagged
 * needs_human_review and gets a plain acknowledgment — the seed for
 * Module 38's human handoff, not a pretend AI resolution.
 *
 * "Approve a purchase" / "pay an outstanding balance" cannot literally
 * happen inside the text exchange — same constraint as Module 50 (no
 * saved-payment infrastructure exists). When exactly one pending
 * unpaid quotation exists, the reply includes context pointing the
 * customer to complete real payment in the app; this does not attempt
 * to disambiguate between multiple pending items from free text alone.
 */
export async function handleInboundMessage(
  supabase: SupabaseClient,
  message: InboundWhatsAppMessage
): Promise<{ customerId: string | null; replySent: boolean }> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("phone", message.fromPhoneNumber)
    .maybeSingle<{ id: string; full_name: string }>();

  const customerId = profile?.id ?? null;

  await supabase.from("whatsapp_messages").insert({
    customer_id: customerId,
    phone_number: message.fromPhoneNumber,
    direction: "INBOUND",
    message_type: message.messageType,
    content: message.text ?? null,
    media_url: message.mediaUrl ?? null,
    whatsapp_message_id: message.whatsappMessageId ?? null,
    needs_human_review: !customerId,
  });

  if (!customerId) {
    await reply(supabase, message.fromPhoneNumber, null, "We couldn't match this number to a Hanna account — please reach out from the app or contact support with your registered number.");
    return { customerId: null, replySent: true };
  }

  if (message.messageType === "IMAGE" && message.mediaBase64 && message.mediaMimeType) {
    const identification = await identifyProductFromImage(message.mediaBase64, message.mediaMimeType);
    const replyText = identification.summary
      ? `${identification.summary}\n\nConfidence: ${identification.confidenceLevel}. Check the app for the full details and to request this item.`
      : "We had trouble identifying that image — try the app's image identification page for a full result.";
    await reply(supabase, message.fromPhoneNumber, customerId, replyText);
    return { customerId, replySent: true };
  }

  if (message.messageType === "IMAGE") {
    // The image bytes weren't actually fetched (see the webhook route
    // for why) — an honest acknowledgment and human-review flag, not
    // a silent fall-through into the text-based concierge branch below
    // with an empty query.
    await supabase
      .from("whatsapp_messages")
      .update({ needs_human_review: true })
      .eq("phone_number", message.fromPhoneNumber)
      .eq("direction", "INBOUND")
      .order("created_at", { ascending: false })
      .limit(1);
    await createHandoff(supabase, {
      customerId,
      triggerSource: "WHATSAPP",
      detectedIssue: "Customer sent a photo via WhatsApp that couldn't be automatically identified (media fetch not implemented — see README).",
    });
    await reply(supabase, message.fromPhoneNumber, customerId, "Thanks for the photo! For the best results, try uploading it directly in the app's image identification page — a team member will also follow up here.");
    return { customerId, replySent: true };
  }

  if (message.messageType === "OTHER") {
    await reply(supabase, message.fromPhoneNumber, customerId, "Thanks for your message — a team member will follow up. For faster help, try the app.");
    return { customerId, replySent: true };
  }

  const text = (message.text ?? "").toLowerCase();

  if (/human|agent|help|falar com|atendente/.test(text)) {
    await supabase
      .from("whatsapp_messages")
      .update({ needs_human_review: true })
      .eq("phone_number", message.fromPhoneNumber)
      .eq("direction", "INBOUND")
      .order("created_at", { ascending: false })
      .limit(1);

    // Module 57: closes the loop this flag exists to seed — a real
    // support_handoffs row with full context assembled at read time,
    // not just a flag with nothing behind it.
    await createHandoff(supabase, {
      customerId,
      triggerSource: "WHATSAPP",
      detectedIssue: message.text ? `Customer asked for a human agent via WhatsApp: "${message.text}"` : "Customer asked for a human agent via WhatsApp",
      customerPreferredResolution: message.text || undefined,
    });

    await reply(supabase, message.fromPhoneNumber, customerId, "Got it — flagging this for a human team member to follow up with you directly.");
    return { customerId, replySent: true };
  }

  if (/status|package|pacote|pedido/.test(text)) {
    const { data: packages } = await supabase
      .from("packages")
      .select("merchant, status")
      .eq("customer_id", customerId)
      .not("status", "eq", "SHIPPED")
      .order("created_at", { ascending: false })
      .limit(5);

    const summary = (packages ?? []).length > 0
      ? (packages ?? []).map((p) => `${p.merchant ?? "Package"}: ${p.status}`).join("\n")
      : "No active packages found right now.";
    await reply(supabase, message.fromPhoneNumber, customerId, `Here's your current package status:\n\n${summary}\n\nFull details in the app.`);
    return { customerId, replySent: true };
  }

  if (/pay|balance|payment|pagar|saldo/.test(text)) {
    // Deliberately starts from personal_shopping_requests, where
    // customer_id is a native column — not from quotations filtered
    // by a joined table's column, which would rely on unverified
    // PostgREST embedded-filter behavior for something high-stakes
    // (returning another customer's pending payment data would be a
    // real data leak, not just a cosmetic bug).
    const { data: myRequests } = await supabase
      .from("personal_shopping_requests")
      .select("description, quotations(id, estimated_total_brl, approved_at)")
      .eq("customer_id", customerId)
      .returns<{ description: string; quotations: { id: string; estimated_total_brl: number; approved_at: string | null }[] }[]>();

    const pending = (myRequests ?? []).flatMap((r) =>
      r.quotations.filter((q) => !q.approved_at).map((q) => ({ description: r.description, estimated_total_brl: q.estimated_total_brl }))
    );

    if (pending.length === 1) {
      const q = pending[0];
      await reply(
        supabase,
        message.fromPhoneNumber,
        customerId,
        `You have one pending quotation: "${q.description}" for R$${q.estimated_total_brl.toFixed(2)}. Open the app to complete payment securely — Hanna never charges your card without you completing checkout yourself.`
      );
    } else {
      await reply(supabase, message.fromPhoneNumber, customerId, "Open the app to see and pay any pending quotations — we couldn't identify a single specific one from this message.");
    }
    return { customerId, replySent: true };
  }

  // Anything else: real product-finding via the same AI concierge the
  // app itself uses, not a separate search implementation.
  const conciergeResult = await askConcierge(message.text ?? "", []);
  await reply(supabase, message.fromPhoneNumber, customerId, conciergeResult.reply ?? "Thanks for the message! Open the Hanna app for the full concierge experience, or ask us to find something specific.");
  return { customerId, replySent: true };
}

async function reply(supabase: SupabaseClient, phoneNumber: string, customerId: string | null, text: string): Promise<void> {
  await sendWhatsAppReply(phoneNumber, text);
  await supabase.from("whatsapp_messages").insert({
    customer_id: customerId,
    phone_number: phoneNumber,
    direction: "OUTBOUND",
    message_type: "TEXT",
    content: text,
  });
}
