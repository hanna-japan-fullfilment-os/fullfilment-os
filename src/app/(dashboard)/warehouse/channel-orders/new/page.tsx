"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PageHeader } from "@/components/PageHeader";
import { PackagePhotoUpload } from "../../PackagePhotoUpload";
import { registerChannelOrder } from "../actions";

const CHANNELS = [
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "TIKTOK", label: "TikTok Shop" },
  { value: "OTHER", label: "Other" },
] as const;

export default function NewChannelOrderPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ accountCreated: boolean } | null>(null);

  const [customerEmail, setCustomerEmail] = useState("");
  const [customerFullName, setCustomerFullName] = useState("");
  const [channel, setChannel] = useState<"WHATSAPP" | "TIKTOK" | "OTHER">("WHATSAPP");
  const [merchant, setMerchant] = useState("");
  const [description, setDescription] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrierName, setCarrierName] = useState("");
  const [weightG, setWeightG] = useState("");
  const [lengthCm, setLengthCm] = useState("");
  const [widthCm, setWidthCm] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!customerEmail.trim() || !merchant.trim()) {
      setError("Customer email and merchant are required");
      return;
    }

    startTransition(async () => {
      const result = await registerChannelOrder({
        customerEmail,
        customerFullName: customerFullName || undefined,
        channel,
        merchant,
        description: description || undefined,
        weightG: weightG ? Number(weightG) : undefined,
        lengthCm: lengthCm ? Number(lengthCm) : undefined,
        widthCm: widthCm ? Number(widthCm) : undefined,
        heightCm: heightCm ? Number(heightCm) : undefined,
        trackingNumber: trackingNumber || undefined,
        carrierName: carrierName || undefined,
        photoUrl,
        notes: notes || undefined,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      setSuccess({ accountCreated: result.accountCreated });
    });
  }

  if (success) {
    return (
      <div>
        <PageHeader eyebrow="Warehouse" title="Order registered" />
        <div className="max-w-md rounded-lg border border-sand-border bg-white/60 p-6">
          <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">
            Package registered and linked to the customer&apos;s account.
          </p>
          {success.accountCreated && (
            <p className="mt-3 text-sm text-slate-muted">
              This customer didn&apos;t have a Hanna Japan account yet — one was created automatically, and
              they&apos;ve been sent an email to set their password. Their warehouse code is ready immediately;
              they don&apos;t need to finish setting up their password before this package (or future ones) can be
              attached to their account.
            </p>
          )}
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => {
                setSuccess(null);
                setCustomerEmail("");
                setCustomerFullName("");
                setMerchant("");
                setDescription("");
                setTrackingNumber("");
                setCarrierName("");
                setWeightG("");
                setLengthCm("");
                setWidthCm("");
                setHeightCm("");
                setNotes("");
                setPhotoUrl(undefined);
              }}
              className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
            >
              Register another
            </button>
            <button
              type="button"
              onClick={() => router.push("/warehouse/inventory")}
              className="rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink hover:border-indigo"
            >
              Go to inventory
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Register a channel order"
        description="For orders placed via WhatsApp, TikTok Shop, or anywhere else without a direct integration. If the customer doesn't have a Hanna Japan account yet, one is created automatically."
      />

      <form onSubmit={handleSubmit} className="max-w-xl space-y-5 rounded-lg border border-sand-border bg-white/60 p-6">
        {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Customer email
            </label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Customer name <span className="normal-case text-slate-muted/70">(if new)</span>
            </label>
            <input
              type="text"
              value={customerFullName}
              onChange={(e) => setCustomerFullName(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Channel</label>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as typeof channel)}
            className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          >
            {CHANNELS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Merchant / store
            </label>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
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
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Tracking number <span className="normal-case text-slate-muted/70">(if known)</span>
            </label>
            <input
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Carrier <span className="normal-case text-slate-muted/70">(if known)</span>
            </label>
            <input
              type="text"
              value={carrierName}
              onChange={(e) => setCarrierName(e.target.value)}
              placeholder="Yamato, Sagawa, Japan Post..."
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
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
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">L (cm)</label>
            <input
              type="number"
              min="0"
              value={lengthCm}
              onChange={(e) => setLengthCm(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">W (cm)</label>
            <input
              type="number"
              min="0"
              value={widthCm}
              onChange={(e) => setWidthCm(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">H (cm)</label>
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
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Registering..." : "Register order"}
        </button>
      </form>
    </div>
  );
}
