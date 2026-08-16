/**
 * WhatsApp Business Cloud API client (Meta). Real implementation, same
 * honest-stub pattern as everywhere else in this codebase — without
 * credentials, this logs and returns mocked: true instead of sending.
 *
 * A REAL CONSTRAINT WORTH KNOWING BEFORE YOU RELY ON THIS: WhatsApp
 * only allows free-form text messages within a 24-hour window after
 * the customer messaged you first. Outside that window — which is the
 * normal case for a proactive "your quotation is ready" notification
 * the business initiates — you must use a pre-approved MESSAGE
 * TEMPLATE, not arbitrary text. This client sends a single-variable
 * template (one body placeholder, filled with the notification text),
 * which is a common, realistic pattern — but the exact template name
 * and its approval in Meta Business Manager is something only you can
 * set up; there was no real WhatsApp Business account available to
 * verify this against. Set WHATSAPP_NOTIFICATION_TEMPLATE_NAME once
 * you've created and approved a template; it defaults to
 * "hanna_notification" as a placeholder.
 */

export interface SendWhatsAppResult {
  ok: boolean;
  mocked: boolean;
  error?: string;
}

const API_VERSION = "v21.0";

/**
 * Module 56: unlike sendWhatsAppMessage below (business-initiated,
 * must use a pre-approved template), this sends plain free-form text —
 * only valid as a REPLY within the 24-hour window after the customer
 * messaged first, per the same constraint documented above. Used by
 * the inbound-message webhook to reply to something a customer just
 * sent, never for proactive outreach.
 */
export async function sendWhatsAppReply(toPhoneNumber: string, messageText: string): Promise<SendWhatsAppResult> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!accessToken || !phoneNumberId) {
    console.log(`[whatsapp:mock-reply] to ${toPhoneNumber}: ${messageText}`);
    return { ok: true, mocked: true };
  }

  const cleanedNumber = toPhoneNumber.replace(/[^\d]/g, "");
  if (!cleanedNumber) {
    return { ok: false, mocked: false, error: "No valid phone number to reply to" };
  }

  try {
    const response = await fetch(`https://graph.facebook.com/${API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: cleanedNumber,
        type: "text",
        text: { body: messageText },
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      return { ok: false, mocked: false, error: `WhatsApp API error (${response.status}): ${body.slice(0, 300)}` };
    }

    return { ok: true, mocked: false };
  } catch (err) {
    return { ok: false, mocked: false, error: err instanceof Error ? err.message : "WhatsApp reply failed" };
  }
}

export async function sendWhatsAppMessage(toPhoneNumber: string, messageText: string): Promise<SendWhatsAppResult> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!accessToken || !phoneNumberId) {
    console.log(`[whatsapp:mock] to ${toPhoneNumber}: ${messageText}`);
    return { ok: true, mocked: true };
  }

  // WhatsApp's API wants digits only, with country code, no +/spaces/dashes.
  const cleanedNumber = toPhoneNumber.replace(/[^\d]/g, "");
  if (!cleanedNumber) {
    return { ok: false, mocked: false, error: "No valid phone number to send to" };
  }

  try {
    const response = await fetch(`https://graph.facebook.com/${API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: cleanedNumber,
        type: "template",
        template: {
          name: process.env.WHATSAPP_NOTIFICATION_TEMPLATE_NAME || "hanna_notification",
          language: { code: "pt_BR" },
          components: [
            {
              type: "body",
              parameters: [{ type: "text", text: messageText }],
            },
          ],
        },
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      return { ok: false, mocked: false, error: `WhatsApp API error (${response.status}): ${body.slice(0, 300)}` };
    }

    return { ok: true, mocked: false };
  } catch (err) {
    return { ok: false, mocked: false, error: err instanceof Error ? err.message : "WhatsApp send failed" };
  }
}
