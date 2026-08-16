"use client";

import { useState } from "react";
import { CustomerSearchSelect } from "./CustomerSearchSelect";
import { PackagePhotoUpload } from "./PackagePhotoUpload";
import { getExpectedPackagesForCustomer, receivePackage, findExpectedPackageByTrackingNumber } from "./actions";
import type { CustomerSearchResult, Package } from "@/lib/types";

type Step = "customer" | "match" | "details" | "done";

export function ReceivingWizard() {
  const [step, setStep] = useState<Step>("customer");
  const [customer, setCustomer] = useState<CustomerSearchResult | null>(null);
  const [expectedPackages, setExpectedPackages] = useState<Package[]>([]);
  const [loadingExpected, setLoadingExpected] = useState(false);
  const [matchedPackage, setMatchedPackage] = useState<Package | null>(null);

  const [merchant, setMerchant] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [description, setDescription] = useState("");
  const [weightG, setWeightG] = useState("");
  const [lengthCm, setLengthCm] = useState("");
  const [widthCm, setWidthCm] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [warehouseLocation, setWarehouseLocation] = useState("");
  const [identificationUncertain, setIdentificationUncertain] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notified, setNotified] = useState(false);

  const [quickTracking, setQuickTracking] = useState("");
  const [quickLookupLoading, setQuickLookupLoading] = useState(false);
  const [quickLookupError, setQuickLookupError] = useState<string | null>(null);

  async function handleQuickLookup() {
    setQuickLookupError(null);
    if (!quickTracking.trim()) return;
    setQuickLookupLoading(true);
    const result = await findExpectedPackageByTrackingNumber(quickTracking);
    setQuickLookupLoading(false);
    if (!result) {
      setQuickLookupError("No customer has pre-registered that tracking number — search by name instead.");
      return;
    }
    setCustomer(result.customer);
    chooseMatch(result.package);
  }

  function handleCustomerSelect(c: CustomerSearchResult) {
    setCustomer(c);
    setLoadingExpected(true);
    getExpectedPackagesForCustomer(c.id).then((pkgs) => {
      setExpectedPackages(pkgs);
      setLoadingExpected(false);
      setStep("match");
    });
  }

  function chooseMatch(pkg: Package | null) {
    setMatchedPackage(pkg);
    if (pkg) {
      setMerchant(pkg.merchant ?? "");
      setTrackingNumber(pkg.tracking_number ?? "");
      setDescription(pkg.description ?? "");
    } else {
      setMerchant("");
      setTrackingNumber("");
      setDescription("");
    }
    setStep("details");
  }

  async function handleConfirm() {
    if (!customer) return;
    setError(null);

    if (!merchant.trim()) {
      setError("Merchant is required");
      return;
    }

    setIsSubmitting(true);
    const result = await receivePackage({
      customerId: customer.id,
      customerEmail: customer.email,
      customerName: customer.full_name,
      existingPackageId: matchedPackage?.id,
      trackingNumber: trackingNumber || undefined,
      merchant,
      description: description || undefined,
      weightG: weightG ? Number(weightG) : undefined,
      lengthCm: lengthCm ? Number(lengthCm) : undefined,
      widthCm: widthCm ? Number(widthCm) : undefined,
      heightCm: heightCm ? Number(heightCm) : undefined,
      notes: notes || undefined,
      photoUrl,
      warehouseLocation: warehouseLocation || undefined,
      identificationUncertain,
    });
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setNotified(result.notified);
    setStep("done");
  }

  function reset() {
    setStep("customer");
    setCustomer(null);
    setExpectedPackages([]);
    setMatchedPackage(null);
    setMerchant("");
    setTrackingNumber("");
    setDescription("");
    setWeightG("");
    setLengthCm("");
    setWidthCm("");
    setHeightCm("");
    setNotes("");
    setPhotoUrl(undefined);
    setError(null);
    setNotified(false);
  }

  return (
    <div className="max-w-xl rounded-lg border border-sand-border bg-white/60 p-6">
      <StepIndicator step={step} />

      {step === "customer" && (
        <div className="mt-5">
          <div className="mb-4 rounded-md border border-dashed border-indigo/40 bg-indigo/5 p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-indigo">
              Quick match by tracking number
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={quickTracking}
                onChange={(e) => setQuickTracking(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleQuickLookup()}
                placeholder="Scan or type the tracking number on the package"
                className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
              <button
                type="button"
                onClick={handleQuickLookup}
                disabled={quickLookupLoading}
                className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
              >
                {quickLookupLoading ? "Looking up..." : "Match"}
              </button>
            </div>
            {quickLookupError && <p className="mt-2 text-xs text-vermilion">{quickLookupError}</p>}
            <p className="mt-2 text-xs text-slate-muted">
              Automatically finds which customer pre-registered this tracking number, if any.
            </p>
          </div>

          <p className="mb-2 text-sm text-slate-muted">Or search for the customer by name:</p>
          <CustomerSearchSelect onSelect={handleCustomerSelect} />
        </div>
      )}

      {step === "match" && customer && (
        <div className="mt-5">
          {loadingExpected ? (
            <p className="text-sm text-slate-muted">Checking for pre-registered tracking numbers...</p>
          ) : expectedPackages.length === 0 ? (
            <div>
              <p className="text-sm text-slate-muted">
                {customer.full_name} hasn&apos;t pre-registered any tracking numbers. Continue to register this
                package directly.
              </p>
              <button
                type="button"
                onClick={() => chooseMatch(null)}
                className="mt-4 rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
              >
                Continue
              </button>
            </div>
          ) : (
            <div>
              <p className="mb-3 text-sm text-slate-muted">
                Is this one of {customer.full_name}&apos;s expected packages?
              </p>
              <div className="space-y-2">
                {expectedPackages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => chooseMatch(p)}
                    className="flex w-full items-center justify-between rounded-md border border-sand-border px-3 py-2 text-left text-sm hover:border-indigo"
                  >
                    <span>
                      <span className="text-ink">{p.merchant || "Unknown merchant"}</span>
                      {p.tracking_number && (
                        <span className="ml-2 font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                          {p.tracking_number}
                        </span>
                      )}
                    </span>
                    <span className="text-xs font-medium text-indigo">Match</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => chooseMatch(null)}
                  className="w-full rounded-md border border-dashed border-sand-border px-3 py-2 text-left text-sm text-slate-muted hover:border-indigo hover:text-indigo"
                >
                  None of these — register a new package
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setStep("customer")}
            className="mt-4 text-xs font-medium text-slate-muted hover:text-ink"
          >
            ← Change customer
          </button>
        </div>
      )}

      {step === "details" && customer && (
        <div className="mt-5 space-y-4">
          {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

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
            />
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
            />
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Warehouse location
            </label>
            <input
              type="text"
              value={warehouseLocation}
              onChange={(e) => setWarehouseLocation(e.target.value)}
              placeholder="e.g. A-12-3"
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={identificationUncertain}
              onChange={(e) => setIdentificationUncertain(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Not fully confident in this customer match — flag for review
          </label>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
            >
              {isSubmitting ? "Confirming..." : "Confirm arrival"}
            </button>
            <button
              type="button"
              onClick={() => setStep("match")}
              className="text-xs font-medium text-slate-muted hover:text-ink"
            >
              ← Back
            </button>
          </div>
        </div>
      )}

      {step === "done" && customer && (
        <div className="mt-5">
          <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">
            Package received for {customer.full_name} and marked ARRIVED.
          </p>
          <p className="mt-2 text-xs text-slate-muted">
            {notified
              ? "Customer notified by email."
              : "Email not sent (no email provider configured yet) — logged in receiving history instead."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
          >
            Receive another package
          </button>
        </div>
      )}
    </div>
  );
}

function StepIndicator({ step }: { step: Step }) {
  const steps: { key: Step; label: string }[] = [
    { key: "customer", label: "Customer" },
    { key: "match", label: "Match" },
    { key: "details", label: "Details" },
    { key: "done", label: "Confirmed" },
  ];
  const activeIndex = steps.findIndex((s) => s.key === step);

  return (
    <div className="flex items-center gap-2 text-xs">
      {steps.map((s, i) => (
        <div key={s.key} className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 font-medium ${
              i <= activeIndex ? "bg-indigo text-paper" : "bg-sand-border text-slate-muted"
            }`}
          >
            {i + 1}. {s.label}
          </span>
          {i < steps.length - 1 && <span className="text-slate-muted">—</span>}
        </div>
      ))}
    </div>
  );
}
