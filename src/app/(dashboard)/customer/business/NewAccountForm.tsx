"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createBusinessAccountAction } from "./actions";
import type { BusinessType } from "@/lib/services/b2b-accounts";

const TYPES: BusinessType[] = [
  "RETAILER", "BEAUTY_SALON", "COLLECTIBLE_STORE", "FASHION_BOUTIQUE", "CONTENT_CREATOR",
  "RESTAURANT", "SPECIALTY_IMPORTER", "PROFESSIONAL_BUYER",
];

export function NewAccountForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType>("RETAILER");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!companyName.trim()) {
      setError("Company name is required");
      return;
    }
    startTransition(async () => {
      const result = await createBusinessAccountAction({ companyName, businessType });
      if (result.error || !result.id) {
        setError(result.error ?? "Failed to create account");
        return;
      }
      router.push(`/customer/business/${result.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 rounded-lg border border-sand-border bg-white/60 p-4">
      {error && <p className="text-xs text-vermilion">{error}</p>}
      <input
        type="text"
        value={companyName}
        onChange={(e) => setCompanyName(e.target.value)}
        placeholder="Company name"
        className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <select
        value={businessType}
        onChange={(e) => setBusinessType(e.target.value as BusinessType)}
        className="rounded-md border border-sand-border bg-white px-2 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      >
        {TYPES.map((t) => (
          <option key={t} value={t}>
            {t.replace(/_/g, " ")}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating..." : "Create account"}
      </button>
    </form>
  );
}
