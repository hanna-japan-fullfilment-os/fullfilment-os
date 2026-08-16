"use client";

import { useState, useTransition, useRef } from "react";
import { useRouter } from "next/navigation";
import { askConciergeAction, createRequestFromSuggestion } from "./actions";
import type { ConciergeMessage, ConciergeSuggestion } from "@/lib/concierge";

interface ChatEntry {
  role: "user" | "assistant";
  content: string;
  suggestions?: ConciergeSuggestion[];
}

export function ConciergeChat() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMediaType, setImageMediaType] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImagePreview(URL.createObjectURL(file));
    setImageMediaType(file.type);

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setImageBase64(result.split(",")[1]);
    };
    reader.readAsDataURL(file);
  }

  function clearImage() {
    setImagePreview(null);
    setImageBase64(undefined);
    setImageMediaType(undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!input.trim() && !imageBase64) return;

    const userEntry: ChatEntry = { role: "user", content: input || "(sent an image)" };
    const nextEntries = [...entries, userEntry];
    setEntries(nextEntries);

    const history: ConciergeMessage[] = entries.map((e) => ({ role: e.role, content: e.content }));
    const messageToSend = input;
    const imgB64 = imageBase64;
    const imgType = imageMediaType;

    setInput("");
    clearImage();

    startTransition(async () => {
      const result = await askConciergeAction(messageToSend, history, imgB64, imgType);

      if (result.error && !result.reply) {
        setError(result.error);
        return;
      }

      setEntries((prev) => [
        ...prev,
        { role: "assistant", content: result.reply ?? "", suggestions: result.suggestions },
      ]);
    });
  }

  function handleUseSuggestion(suggestion: ConciergeSuggestion) {
    startTransition(async () => {
      const result = await createRequestFromSuggestion(suggestion);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/customer/shopping-requests");
    });
  }

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div className="min-h-[200px] space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
        {entries.length === 0 && (
          <p className="text-sm text-slate-muted">
            Try: &quot;Find me a Japanese sunscreen for oily skin, under R$150 before international
            shipping.&quot;
          </p>
        )}

        {entries.map((entry, i) => (
          <div key={i} className={entry.role === "user" ? "text-right" : ""}>
            <div
              className={`inline-block max-w-[85%] rounded-lg px-4 py-2 text-sm ${
                entry.role === "user" ? "bg-indigo text-paper" : "bg-paper text-ink"
              }`}
            >
              {entry.content}
            </div>

            {entry.suggestions && entry.suggestions.length > 0 && (
              <div className="mt-2 space-y-2 text-left">
                {entry.suggestions.map((s, j) => (
                  <div key={j} className="rounded-md border border-indigo/30 bg-indigo/5 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-ink">{s.productName}</p>
                      {s.tradeoffLabel && (
                        <span className="rounded-full bg-indigo px-2 py-0.5 text-[10px] font-medium text-paper">
                          {s.tradeoffLabel}
                        </span>
                      )}
                    </div>
                    {s.estimatedPriceJpy && (
                      <p className="text-xs text-slate-muted">¥{s.estimatedPriceJpy.toLocaleString()}</p>
                    )}
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-muted">
                      {s.condition && <span>Condition: {s.condition}</span>}
                      {s.sellerConfidence && <span>Seller confidence: {s.sellerConfidence.replace("_", " ").toLowerCase()}</span>}
                    </div>
                    {s.estimatedFinalCostBrlLow !== null && s.estimatedFinalCostBrlHigh !== null && (
                      <p className="mt-1 text-xs font-medium text-sage">
                        Est. final cost: R${s.estimatedFinalCostBrlLow.toFixed(0)}–{s.estimatedFinalCostBrlHigh.toFixed(0)}
                      </p>
                    )}
                    {s.estimatedDeliveryDaysMin !== null && s.estimatedDeliveryDaysMax !== null && (
                      <p className="text-xs text-slate-muted">
                        Est. delivery: {s.estimatedDeliveryDaysMin}–{s.estimatedDeliveryDaysMax} days
                      </p>
                    )}
                    {s.notes && <p className="mt-1 text-xs text-slate-muted">{s.notes}</p>}
                    {s.url && (
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 block text-xs text-indigo hover:underline"
                      >
                        View listing
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUseSuggestion(s)}
                      disabled={isPending}
                      className="mt-2 rounded-md bg-indigo px-3 py-1 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
                    >
                      Request this item
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {isPending && <p className="text-sm text-slate-muted">Searching...</p>}
      </div>

      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <form onSubmit={handleSend} className="space-y-2">
        {imagePreview && (
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imagePreview}
              alt="Attached"
              className="h-16 w-16 rounded-md border border-sand-border object-cover"
            />
            <button type="button" onClick={clearImage} className="text-xs text-vermilion hover:underline">
              Remove image
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe what you're looking for..."
            className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="hidden"
            id="concierge-image-input"
          />
          <label
            htmlFor="concierge-image-input"
            className="cursor-pointer rounded-md border border-sand-border px-3 py-2 text-sm text-ink hover:border-indigo"
          >
            📷
          </label>
          <button
            type="submit"
            disabled={isPending || (!input.trim() && !imageBase64)}
            className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
