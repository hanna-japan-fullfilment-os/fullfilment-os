"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createServiceRequestAction } from "./actions";
import type { MarketplaceServiceType } from "@/lib/services/service-marketplace";

const SERVICE_TYPES: { value: MarketplaceServiceType; label: string }[] = [
  { value: "AUTHENTICATION", label: "Authentication" },
  { value: "ELECTRONICS_TESTING", label: "Electronics testing" },
  { value: "CLOTHING_MEASUREMENTS", label: "Clothing measurements" },
  { value: "SNEAKER_CONDITION_INSPECTION", label: "Sneaker condition inspection" },
  { value: "WATCH_INSPECTION", label: "Watch inspection" },
  { value: "BEAUTY_INGREDIENT_ANALYSIS", label: "Beauty ingredient analysis" },
  { value: "COLLECTIBLE_GRADING_PREPARATION", label: "Collectible grading preparation" },
  { value: "JAPANESE_WARRANTY_REGISTRATION", label: "Japanese warranty registration" },
  { value: "ENGRAVING", label: "Engraving" },
  { value: "GIFT_WRAPPING", label: "Gift wrapping" },
  { value: "REPAIR", label: "Repair" },
  { value: "CLEANING", label: "Cleaning" },
  { value: "PROFESSIONAL_PHOTOGRAPHY", label: "Professional photography" },
];

export function NewRequestForm({ availablePackages }: { availablePackages: { id: string; merchant: string | null }[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [packageId, setPackageId] = useState("");
  const [serviceType, setServiceType] = useState<MarketplaceServiceType>("AUTHENTICATION");
  const [notes, setNotes] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!packageId) {
      setError("Choose a package");
      return;
    }
    startTransition(async () => {
      const result = await createServiceRequestAction({ packageId, serviceType, customerNotes: notes || undefined });
      if (result.error || !result.id) {
        setError(result.error ?? "Failed to create request");
        return;
      }
      router.push(`/customer/services/${result.id}`);
    });
  }

  if (availablePackages.length === 0) {
    return <p className="text-sm text-slate-muted">No packages currently available for a service request.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <select
          value={packageId}
          onChange={(e) => setPackageId(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          <option value="">Choose a package</option>
          {availablePackages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.merchant ?? "Package"}
            </option>
          ))}
        </select>
        <select
          value={serviceType}
          onChange={(e) => setServiceType(e.target.value as MarketplaceServiceType)}
          className="rounded-md border border-sand-border bg-white px-2 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          {SERVICE_TYPES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Anything the provider should know"
        rows={2}
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Requesting..." : "Request service"}
      </button>
    </form>
  );
}
