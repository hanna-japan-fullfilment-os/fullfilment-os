"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createShoppingRequest } from "./actions";
import { ScreenshotUpload } from "./ScreenshotUpload";
import type { PurchaseMode } from "@/lib/types";

const MODE_LABELS: Record<PurchaseMode, { label: string; description: string }> = {
  BUY_FOR_ME: { label: "Buy it for me", description: "You have the link — we purchase it once you approve the quote." },
  FIND_FOR_ME: { label: "Find it for me", description: "Describe it and we'll search for suitable options." },
  NEGOTIATE_FOR_ME: { label: "Negotiate for me", description: "We'll ask the seller questions or confirm availability first." },
  BID_FOR_ME: { label: "Bid for me", description: "For auctions — set your max bid and conditions." },
  VISIT_STORE_FOR_ME: { label: "Visit a store for me", description: "For physical-only items, pop-ups, or local events." },
  RESERVE_FOR_ME: { label: "Reserve it for me", description: "For preorders, lotteries, or scheduled releases." },
};

export function NewRequestForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [purchaseMode, setPurchaseMode] = useState<PurchaseMode>("BUY_FOR_ME");
  const [description, setDescription] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState<string | undefined>(undefined);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [model, setModel] = useState("");
  const [budgetJpy, setBudgetJpy] = useState("");
  const [preferredDeadline, setPreferredDeadline] = useState("");

  // BID_FOR_ME fields
  const [maxBidJpy, setMaxBidJpy] = useState("");
  const [autoBidAuthorized, setAutoBidAuthorized] = useState(false);
  const [shippingCostCeilingJpy, setShippingCostCeilingJpy] = useState("");
  const [requiredCondition, setRequiredCondition] = useState("");
  const [allowSimilarListing, setAllowSimilarListing] = useState(false);

  // VISIT_STORE_FOR_ME fields
  const [storeName, setStoreName] = useState("");
  const [storeLocation, setStoreLocation] = useState("");
  const [eventDetails, setEventDetails] = useState("");

  // RESERVE_FOR_ME fields
  const [releaseDate, setReleaseDate] = useState("");
  const [lotteryEntryRequired, setLotteryEntryRequired] = useState(false);
  const [backupChoice, setBackupChoice] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError("Tell us what you're looking for");
      return;
    }

    let modeDetails: Record<string, unknown> | undefined;
    if (purchaseMode === "BID_FOR_ME") {
      if (!maxBidJpy) {
        setError("Set a maximum bid");
        return;
      }
      modeDetails = {
        maxBidJpy: Number(maxBidJpy),
        autoBidAuthorized,
        shippingCostCeilingJpy: shippingCostCeilingJpy ? Number(shippingCostCeilingJpy) : undefined,
        requiredCondition: requiredCondition || undefined,
        allowSimilarListing,
      };
    } else if (purchaseMode === "VISIT_STORE_FOR_ME") {
      if (!storeName.trim()) {
        setError("Tell us which store or location");
        return;
      }
      modeDetails = { storeName, storeLocation: storeLocation || undefined, eventDetails: eventDetails || undefined };
    } else if (purchaseMode === "RESERVE_FOR_ME") {
      modeDetails = {
        releaseDate: releaseDate || undefined,
        lotteryEntryRequired,
        backupChoice: backupChoice || undefined,
      };
    }

    startTransition(async () => {
      const result = await createShoppingRequest({
        description,
        productUrl: productUrl || undefined,
        screenshotUrl,
        size: size || undefined,
        color: color || undefined,
        model: model || undefined,
        budgetJpy: budgetJpy ? Number(budgetJpy) : undefined,
        preferredDeadline: preferredDeadline || undefined,
        purchaseMode,
        modeDetails,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      router.push("/customer/shopping-requests");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-5 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">How can we help?</label>
        <select
          value={purchaseMode}
          onChange={(e) => setPurchaseMode(e.target.value as PurchaseMode)}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          {(Object.keys(MODE_LABELS) as PurchaseMode[]).map((m) => (
            <option key={m} value={m}>
              {MODE_LABELS[m].label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-muted">{MODE_LABELS[purchaseMode].description}</p>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          What are you looking for?
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          required
          placeholder="Pokémon Center exclusive Pikachu plush, sealed"
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Product link <span className="normal-case text-slate-muted/70">(if you have one)</span>
        </label>
        <input
          type="url"
          value={productUrl}
          onChange={(e) => setProductUrl(e.target.value)}
          placeholder="https://..."
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <ScreenshotUpload onUploaded={setScreenshotUrl} />

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Size</label>
          <input
            type="text"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Color</label>
          <input
            type="text"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Model</label>
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Budget (¥) <span className="normal-case text-slate-muted/70">(optional)</span>
          </label>
          <input
            type="number"
            min="0"
            value={budgetJpy}
            onChange={(e) => setBudgetJpy(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Preferred delivery deadline
          </label>
          <input
            type="date"
            value={preferredDeadline}
            onChange={(e) => setPreferredDeadline(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      {purchaseMode === "BID_FOR_ME" && (
        <div className="space-y-3 rounded-md border border-sand-border bg-paper p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Auction details</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Maximum bid (¥)
              </label>
              <input
                type="number"
                min="0"
                value={maxBidJpy}
                onChange={(e) => setMaxBidJpy(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Shipping-cost ceiling (¥)
              </label>
              <input
                type="number"
                min="0"
                value={shippingCostCeilingJpy}
                onChange={(e) => setShippingCostCeilingJpy(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Required condition
            </label>
            <input
              type="text"
              value={requiredCondition}
              onChange={(e) => setRequiredCondition(e.target.value)}
              placeholder="e.g. PSA 9 or better, unopened"
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={autoBidAuthorized}
              onChange={(e) => setAutoBidAuthorized(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Hanna may place automatic bids up to my maximum
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={allowSimilarListing}
              onChange={(e) => setAllowSimilarListing(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Hanna may select a similar listing if this one is missed
          </label>
        </div>
      )}

      {purchaseMode === "VISIT_STORE_FOR_ME" && (
        <div className="space-y-3 rounded-md border border-sand-border bg-paper p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Store visit details</p>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Store name</label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Location <span className="normal-case text-slate-muted/70">(city, area, or address)</span>
            </label>
            <input
              type="text"
              value={storeLocation}
              onChange={(e) => setStoreLocation(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Event details <span className="normal-case text-slate-muted/70">(pop-up dates, queue info, etc.)</span>
            </label>
            <textarea
              value={eventDetails}
              onChange={(e) => setEventDetails(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>
      )}

      {purchaseMode === "RESERVE_FOR_ME" && (
        <div className="space-y-3 rounded-md border border-sand-border bg-paper p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Reservation details</p>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Release date <span className="normal-case text-slate-muted/70">(if known)</span>
            </label>
            <input
              type="date"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Backup choice <span className="normal-case text-slate-muted/70">(if the lottery/preorder doesn&apos;t go through)</span>
            </label>
            <input
              type="text"
              value={backupChoice}
              onChange={(e) => setBackupChoice(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={lotteryEntryRequired}
              onChange={(e) => setLotteryEntryRequired(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            This requires entering a lottery — not guaranteed
          </label>
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Submitting..." : "Submit request"}
      </button>
    </form>
  );
}
