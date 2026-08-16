import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { handleInboundMessage, type InboundWhatsAppMessage } from "@/lib/services/whatsapp-concierge";

/**
 * GET /api/webhooks/whatsapp — Meta's webhook verification handshake.
 * When you register this URL in Meta's App Dashboard, Meta sends a GET
 * with hub.mode=subscribe, hub.verify_token=<what you configured
 * there>, and hub.challenge=<random string>. Respond with the raw
 * challenge value if the token matches WHATSAPP_WEBHOOK_VERIFY_TOKEN,
 * or Meta won't activate the webhook. This part follows Meta's
 * publicly documented protocol exactly and needs no live account to
 * get right.
 */
export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

/**
 * POST /api/webhooks/whatsapp — real inbound messages from Meta's
 * Cloud API. Payload shape follows Meta's documented webhook schema
 * (entry[].changes[].value.messages[]). HONEST LIMITATION: this was
 * never tested against a real live payload — there was no WhatsApp
 * Business account available in this environment to verify against,
 * same limitation already documented for sendWhatsAppMessage. Parses
 * text and image message types; other types (location, documents,
 * etc.) are logged with message_type OTHER and flagged for human
 * review rather than guessed at.
 */
export async function POST(request: NextRequest) {
  const supabase = createServiceRoleClient();

  try {
    const payload = await request.json();
    const entries = payload.entry ?? [];

    for (const entry of entries) {
      for (const change of entry.changes ?? []) {
        const messages = change.value?.messages ?? [];

        for (const msg of messages) {
          const fromPhoneNumber = msg.from as string;
          if (!fromPhoneNumber) continue;

          let inbound: InboundWhatsAppMessage;

          if (msg.type === "text") {
            inbound = { fromPhoneNumber, messageType: "TEXT", text: msg.text?.body, whatsappMessageId: msg.id };
          } else if (msg.type === "image") {
            // Meta sends a media ID, not the image bytes directly —
            // downloading it requires a follow-up authenticated GET to
            // Meta's media API, which needs the same live account this
            // module couldn't test against. This logs the message and
            // flags it for staff rather than pretending to identify an
            // image it never actually fetched.
            inbound = { fromPhoneNumber, messageType: "IMAGE", whatsappMessageId: msg.id };
          } else {
            inbound = { fromPhoneNumber, messageType: "OTHER", whatsappMessageId: msg.id };
          }

          await handleInboundMessage(supabase, inbound);
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("WhatsApp webhook processing error:", err);
    return NextResponse.json({ received: true });
  }
}
