/**
 * Minimal email sender. No provider is wired up yet — without
 * credentials for something like Resend, Postmark, or SES there's
 * nothing real to send through, so this logs the message and reports
 * itself as "not actually sent" rather than pretending it delivered.
 *
 * To go live: pick a provider, add its API key as an env var, and
 * replace the body of this function with a real API call. Every caller
 * in the app already treats the result as fallible (`ok: false` is a
 * normal, handled case), so wiring in a provider later doesn't require
 * touching call sites.
 */
export interface SendEmailInput {
  to: string;
  subject: string;
  body: string;
}

export interface SendEmailResult {
  ok: boolean;
  mocked: boolean;
  error?: string;
}

export async function sendEmail({ to, subject, body }: SendEmailInput): Promise<SendEmailResult> {
  if (!process.env.EMAIL_PROVIDER_API_KEY) {
    console.log(`[email:mock] to=${to} subject="${subject}"\n${body}`);
    return { ok: false, mocked: true };
  }

  // Real provider integration goes here once EMAIL_PROVIDER_API_KEY is set.
  // Left unimplemented on purpose rather than guessing at a provider's API.
  console.log(`[email:unconfigured] to=${to} subject="${subject}"`);
  return { ok: false, mocked: true, error: "No email provider integration implemented yet" };
}
