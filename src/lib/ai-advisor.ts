import Anthropic from "@anthropic-ai/sdk";

/**
 * shouldWaitForConsolidation (spec name) — a genuinely useful place for
 * an LLM call, per Module 15's own guidance: it's a judgment call over
 * a handful of structured numbers, not a high-stakes automated action.
 * Unlike the Japan Post/payment stubs elsewhere in this codebase, an
 * Anthropic API key is something a real deployment can actually obtain
 * (self-serve, no business partnership needed) — so this is a real
 * integration, not a mock, with a graceful fallback if unconfigured.
 *
 * This function only ever returns advice text for a human to read. It
 * never changes any status, never delays a shipment, never decides
 * anything on the customer's behalf — every caller must treat the
 * result as a suggestion to display, not an instruction to act on.
 */
export interface ConsolidationAdviceInput {
  storedPackages: { merchant: string | null; weightG: number | null }[];
  arrivingSoon: { merchant: string | null; expectedArrivalDate: string | null }[];
}

export interface ConsolidationAdviceResult {
  advice: string | null;
  mocked: boolean;
  error?: string;
}

export async function getConsolidationAdvice(
  input: ConsolidationAdviceInput
): Promise<ConsolidationAdviceResult> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      advice: null,
      mocked: true,
      error: "AI advisor isn't configured yet (no ANTHROPIC_API_KEY) — this feature is optional and everything else works without it.",
    };
  }

  const storedSummary =
    input.storedPackages
      .map((p) => `- ${p.merchant ?? "an item"} (${p.weightG ? `${(p.weightG / 1000).toFixed(2)} kg` : "weight unknown"})`)
      .join("\n") || "none";

  const arrivingSummary =
    input.arrivingSoon
      .map((p) => `- ${p.merchant ?? "an item"}, expected ${p.expectedArrivalDate ?? "soon"}`)
      .join("\n") || "none";

  const prompt = `A customer of a Japan package-forwarding service is deciding whether to ship their stored packages now, or wait for more packages to arrive so they can combine more into one box and split the fixed shipping cost across more items.

Packages currently in storage, ready to ship:
${storedSummary}

Packages expected to arrive soon (not yet arrived):
${arrivingSummary}

In 2-3 short sentences, give the customer honest, practical advice on whether waiting is likely worth it, or whether they should just ship now. Be conservative: if there isn't enough information here to say anything confident (e.g. nothing is arriving soon, or you don't know shipping rates), say so plainly rather than guessing. Do not invent specific prices, savings amounts, or dates you weren't given.`;

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 200,
      messages: [{ role: "user", content: prompt }],
    });

    const text = message.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    return { advice: text || null, mocked: false };
  } catch (err) {
    return {
      advice: null,
      mocked: false,
      error: err instanceof Error ? err.message : "AI advisor request failed",
    };
  }
}
