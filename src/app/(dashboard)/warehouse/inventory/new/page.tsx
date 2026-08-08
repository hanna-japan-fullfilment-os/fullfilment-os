"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PageHeader } from "@/components/PageHeader";
import { CustomerSearchSelect } from "../../CustomerSearchSelect";
import { PackagePhotoUpload } from "../../PackagePhotoUpload";
import { StatusSelect } from "../../StatusSelect";
import { createPackage } from "../../actions";
import type { CustomerSearchResult, PackageStatus } from "@/lib/types";

export default function NewPackagePage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [customer, setCustomer] = useState<CustomerSearchResult | null>(null);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [merchant, setMerchant] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<PackageStatus>("ARRIVED");
  const [weightG, setWeightG] = useState("");
  const [lengthCm, setLengthCm] = useState("");
  const [widthCm, setWidthCm] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!customer) {
      setError("Select a customer first");
      return;
    }
    if (!merchant.trim()) {
      setError("Merchant is required");
      return;
    }

    startTransition(async () => {
      const result = await createPackage({
        customerId: customer.id,
        trackingNumber: trackingNumber || undefined,
        merchant,
        description: description || undefined,
        status,
        weightG: weightG ? Number(weightG) : undefined,
        lengthCm: lengthCm ? Number(lengthCm) : undefined,
        widthCm: widthCm ? Number(widthCm) : undefined,
        heightCm: heightCm ? Number(heightCm) : undefined,
        notes: notes || undefined,
        photoUrl,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      router.push("/warehouse/inventory");
    });
  }

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Register a package"
        description="Log a package that's arrived, whether or not the customer added a tracking number in advance."
      />

      <form onSubmit={handleSubmit} className="max-w-xl space-y-5 rounded-lg border border-sand-border bg-white/60 p-6">
        {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Customer
          </label>
          <div className="mt-1">
            <CustomerSearchSelect onSelect={setCustomer} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Merchant
            </label>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              placeholder="Mercari, Amazon Japan..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Tracking number
            </label>
            <input
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Description
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            placeholder="Pokémon figure, face cream..."
          />
        </div>

        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Status
          </label>
          <StatusSelect value={status} onChange={setStatus} />
        </div>

        <div className="grid grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Weight (g)
            </label>
            <input
              type="number"
              min="0"
              value={weightG}
              onChange={(e) => setWeightG(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              L (cm)
            </label>
            <input
              type="number"
              min="0"
              value={lengthCm}
              onChange={(e) => setLengthCm(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              W (cm)
            </label>
            <input
              type="number"
              min="0"
              value={widthCm}
              onChange={(e) => setWidthCm(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              H (cm)
            </label>
            <input
              type="number"
              min="0"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>

        <PackagePhotoUpload onUploaded={setPhotoUrl} />

        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            placeholder="Anything the customer or next staff member should know"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Saving..." : "Save package"}
        </button>
      </form>
    </div>
  );
}
