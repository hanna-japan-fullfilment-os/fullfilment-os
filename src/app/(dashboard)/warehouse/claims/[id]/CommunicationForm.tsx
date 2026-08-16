"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { logCommunicationAction } from "../actions";

export function CommunicationForm({ claimId }: { claimId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [direction, setDirection] = useState<"SENT" | "RECEIVED">("SENT");
  const [party, setParty] = useState<"SELLER" | "CARRIER">("SELLER");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!content.trim()) {
      setError("Enter what was communicated");
      return;
    }
    startTransition(async () => {
      const result = await logCommunicationAction(claimId, { direction, party, content });
      if (result.error) {
        setError(result.error);
        return;
      }
      setContent("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-md border border-sand-border bg-paper p-3">
      {error && <p className="text-xs text-vermilion">{error}</p>}
      <div className="flex gap-2">
        <select
          value={direction}
          onChange={(e) => setDirection(e.target.value as "SENT" | "RECEIVED")}
          className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          <option value="SENT">Sent</option>
          <option value="RECEIVED">Received</option>
        </select>
        <select
          value={party}
          onChange={(e) => setParty(e.target.value as "SELLER" | "CARRIER")}
          className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          <option value="SELLER">Seller</option>
          <option value="CARRIER">Carrier</option>
        </select>
      </div>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="What was communicated"
        rows={2}
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Logging..." : "Log communication"}
      </button>
    </form>
  );
}
