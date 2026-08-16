"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPartnerAction } from "./actions";
import type { PartnerType } from "@/lib/services/white-label-partners";

const TYPES: PartnerType[] = ["JAPANESE_RETAILER", "BRAZILIAN_STORE", "INFLUENCER", "TRAVEL_COMPANY", "BEAUTY_PROFESSIONAL", "MARKETPLACE_COMMUNITY"];

export function NewPartnerForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [partnerName, setPartnerName] = useState("");
  const [partnerType, setPartnerType] = useState<PartnerType>("INFLUENCER");
  const [contactEmail, setContactEmail] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!partnerName.trim() || !contactEmail.trim()) {
      setError("Partner name and contact email are required");
      return;
    }
    startTransition(async () => {
      const result = await createPartnerAction({ partnerName, partnerType, contactEmail });
      if (result.error) {
        setError(result.error);
        return;
      }
      setPartnerName("");
      setContactEmail("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap gap-2 rounded-lg border border-sand-border bg-white/60 p-4">
      {error && <p className="w-full text-xs text-vermilion">{error}</p>}
      <input
        type="text"
        value={partnerName}
        onChange={(e) => setPartnerName(e.target.value)}
        placeholder="Partner name"
        className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <select
        value={partnerType}
        onChange={(e) => setPartnerType(e.target.value as PartnerType)}
        className="rounded-md border border-sand-border bg-white px-2 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      >
        {TYPES.map((t) => (
          <option key={t} value={t}>
            {t.replace(/_/g, " ")}
          </option>
        ))}
      </select>
      <input
        type="email"
        value={contactEmail}
        onChange={(e) => setContactEmail(e.target.value)}
        placeholder="Contact email"
        className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating..." : "Create partner"}
      </button>
    </form>
  );
}
