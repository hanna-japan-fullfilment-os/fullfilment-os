"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { uploadShipmentEvidencePhoto, addShipmentEvidencePhoto } from "../actions";

export function EvidencePhotoUpload({ shipmentId, existingUrls }: { shipmentId: string; existingUrls: string[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const formData = new FormData();
    formData.set("file", file);

    startTransition(async () => {
      const uploadResult = await uploadShipmentEvidencePhoto(formData);
      if (uploadResult.error || !uploadResult.url) {
        setError(uploadResult.error ?? "Upload failed");
        return;
      }
      const saveResult = await addShipmentEvidencePhoto(shipmentId, uploadResult.url);
      if (saveResult.error) {
        setError(saveResult.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-5">
      <h3 className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
        Final evidence photographs
      </h3>
      {existingUrls.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-2">
          {existingUrls.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={url} alt={`Evidence ${i + 1}`} className="h-20 w-full rounded-md border border-sand-border object-cover" />
          ))}
        </div>
      )}
      <input
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        disabled={isPending}
        className="text-sm text-ink file:mr-3 file:rounded-md file:border-0 file:bg-indigo file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-paper hover:file:bg-indigo-deep"
      />
      {isPending && <p className="mt-1 text-xs text-slate-muted">Uploading...</p>}
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
    </div>
  );
}
