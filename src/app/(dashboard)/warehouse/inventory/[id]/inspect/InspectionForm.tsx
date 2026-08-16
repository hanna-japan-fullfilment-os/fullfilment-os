"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { recordInspection, uploadInspectionMedia } from "./actions";
import type { InspectionChecklist, InspectionTier, InspectionOverallResult } from "./actions";

export function InspectionForm({ packageId, defaultTier }: { packageId: string; defaultTier: InspectionTier }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isUploading, startUploading] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [tier, setTier] = useState<InspectionTier>(defaultTier);
  const [overallResult, setOverallResult] = useState<InspectionOverallResult>("PASSED");
  const [notes, setNotes] = useState("");
  const [feeJpy, setFeeJpy] = useState("0");

  const [packageCountCorrect, setPackageCountCorrect] = useState(true);
  const [exteriorDamage, setExteriorDamage] = useState(false);
  const [exteriorDamageNotes, setExteriorDamageNotes] = useState("");
  const [productMatchesOrder, setProductMatchesOrder] = useState(true);

  const [colorConfirmed, setColorConfirmed] = useState(true);
  const [sizeConfirmed, setSizeConfirmed] = useState(true);
  const [modelConfirmed, setModelConfirmed] = useState(true);
  const [serialNumber, setSerialNumber] = useState("");
  const [labelPhotoUrl, setLabelPhotoUrl] = useState("");
  const [expirationDate, setExpirationDate] = useState("");
  const [visibleDefects, setVisibleDefects] = useState(false);
  const [visibleDefectsNotes, setVisibleDefectsNotes] = useState("");
  const [accessoriesExpectedCount, setAccessoriesExpectedCount] = useState("");
  const [accessoriesActualCount, setAccessoriesActualCount] = useState("");
  const [powersOn, setPowersOn] = useState<string>("");

  const [videoUrl, setVideoUrl] = useState("");

  function handleLabelPhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.set("file", file);
    startUploading(async () => {
      const result = await uploadInspectionMedia(formData);
      if (result.url) setLabelPhotoUrl(result.url);
      else setError(result.error ?? "Upload failed");
    });
  }

  function handleVideoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.set("file", file);
    startUploading(async () => {
      const result = await uploadInspectionMedia(formData);
      if (result.url) setVideoUrl(result.url);
      else setError(result.error ?? "Upload failed");
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (tier === "PREMIUM_VIDEO" && !videoUrl) {
      setError("Premium video inspections require an uploaded video");
      return;
    }

    const checklist: InspectionChecklist = {
      packageCountCorrect,
      exteriorDamage,
      exteriorDamageNotes: exteriorDamageNotes || undefined,
      productMatchesOrder,
    };

    if (tier === "DETAILED" || tier === "PREMIUM_VIDEO") {
      checklist.colorConfirmed = colorConfirmed;
      checklist.sizeConfirmed = sizeConfirmed;
      checklist.modelConfirmed = modelConfirmed;
      checklist.serialNumber = serialNumber || undefined;
      checklist.labelPhotoUrl = labelPhotoUrl || undefined;
      checklist.expirationDate = expirationDate || undefined;
      checklist.visibleDefects = visibleDefects;
      checklist.visibleDefectsNotes = visibleDefectsNotes || undefined;
      checklist.accessoriesExpectedCount = accessoriesExpectedCount ? Number(accessoriesExpectedCount) : undefined;
      checklist.accessoriesActualCount = accessoriesActualCount ? Number(accessoriesActualCount) : undefined;
      checklist.powersOn = powersOn === "" ? undefined : powersOn === "true";
    }

    startTransition(async () => {
      const result = await recordInspection(packageId, {
        tier,
        checklist,
        videoUrl: tier === "PREMIUM_VIDEO" ? videoUrl : undefined,
        overallResult,
        notes: notes || undefined,
        feeJpy: Number(feeJpy) || 0,
      });

      if (result.error) {
        setError(result.error);
        return;
      }
      router.push(`/warehouse/inventory/${packageId}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Inspection tier
        </label>
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value as InspectionTier)}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          <option value="FREE">Free arrival check</option>
          <option value="DETAILED">Detailed inspection</option>
          <option value="PREMIUM_VIDEO">Premium video</option>
        </select>
      </div>

      <div className="space-y-2 border-t border-sand-border pt-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Free check</p>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={packageCountCorrect} onChange={(e) => setPackageCountCorrect(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Correct number of packages
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={exteriorDamage} onChange={(e) => setExteriorDamage(e.target.checked)} className="h-4 w-4 accent-vermilion" />
          Visible exterior damage
        </label>
        {exteriorDamage && (
          <input
            type="text"
            value={exteriorDamageNotes}
            onChange={(e) => setExteriorDamageNotes(e.target.value)}
            placeholder="Describe the damage"
            className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        )}
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={productMatchesOrder} onChange={(e) => setProductMatchesOrder(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Product broadly matches the order
        </label>
      </div>

      {(tier === "DETAILED" || tier === "PREMIUM_VIDEO") && (
        <div className="space-y-3 border-t border-sand-border pt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Detailed check</p>
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={colorConfirmed} onChange={(e) => setColorConfirmed(e.target.checked)} className="h-4 w-4 accent-indigo" />
              Color confirmed
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={sizeConfirmed} onChange={(e) => setSizeConfirmed(e.target.checked)} className="h-4 w-4 accent-indigo" />
              Size confirmed
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={modelConfirmed} onChange={(e) => setModelConfirmed(e.target.checked)} className="h-4 w-4 accent-indigo" />
              Model confirmed
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Serial number
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Expiration date <span className="normal-case text-slate-muted/70">(if applicable)</span>
              </label>
              <input
                type="date"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Accessories expected
              </label>
              <input
                type="number"
                min="0"
                value={accessoriesExpectedCount}
                onChange={(e) => setAccessoriesExpectedCount(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Accessories counted
              </label>
              <input
                type="number"
                min="0"
                value={accessoriesActualCount}
                onChange={(e) => setAccessoriesActualCount(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Powers on <span className="normal-case text-slate-muted/70">(leave blank if not applicable)</span>
            </label>
            <select
              value={powersOn}
              onChange={(e) => setPowersOn(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            >
              <option value="">N/A</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={visibleDefects} onChange={(e) => setVisibleDefects(e.target.checked)} className="h-4 w-4 accent-vermilion" />
            Visible defects
          </label>
          {visibleDefects && (
            <input
              type="text"
              value={visibleDefectsNotes}
              onChange={(e) => setVisibleDefectsNotes(e.target.value)}
              placeholder="Describe the defect"
              className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          )}

          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Label/serial photo
            </label>
            <input type="file" accept="image/*" onChange={handleLabelPhotoUpload} disabled={isUploading} className="mt-1 text-sm" />
            {labelPhotoUrl && <p className="mt-1 text-xs text-sage">Uploaded</p>}
          </div>
        </div>
      )}

      {tier === "PREMIUM_VIDEO" && (
        <div className="space-y-2 border-t border-sand-border pt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Premium video</p>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Video showing product, packaging, serial number, seals, and condition
          </label>
          <input type="file" accept="video/*" onChange={handleVideoUpload} disabled={isUploading} className="mt-1 text-sm" />
          {videoUrl && <p className="mt-1 text-xs text-sage">Uploaded</p>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 border-t border-sand-border pt-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Overall result
          </label>
          <select
            value={overallResult}
            onChange={(e) => setOverallResult(e.target.value as InspectionOverallResult)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          >
            <option value="PASSED">Passed</option>
            <option value="FAILED">Issue found</option>
            <option value="NEEDS_REVIEW">Needs review</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Inspection fee (¥)
          </label>
          <input
            type="number"
            min="0"
            value={feeJpy}
            onChange={(e) => setFeeJpy(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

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
        disabled={isPending || isUploading}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Record inspection"}
      </button>
    </form>
  );
}
