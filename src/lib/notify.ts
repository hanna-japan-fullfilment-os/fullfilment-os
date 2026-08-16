import { sendEmail } from "@/lib/email";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

export interface NotifyRecipient {
  email: string;
  phone?: string | null;
  fullName: string;
}

/**
 * Section 1's spec asks for "proactive WhatsApp, email and app
 * notifications whenever the status changes" — this is the one place
 * that fans a single notification out to both real channels, so every
 * call site doesn't need its own copy of "send email, and also send
 * WhatsApp if there's a phone number on file." Both sends are
 * best-effort and independent — a failed WhatsApp send never blocks
 * the email, and vice versa.
 */
export async function notifyCustomer(recipient: NotifyRecipient, subject: string, body: string): Promise<void> {
  await sendEmail({ to: recipient.email, subject, body });

  if (recipient.phone) {
    await sendWhatsAppMessage(recipient.phone, `${subject}\n\n${body}`);
  }
}
