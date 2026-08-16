"use client";

import { useState, useTransition } from "react";
import { uploadScreenshot } from "./actions";

export function ScreenshotUpload({ onUploaded }: { onUploaded: (url: string) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setPreview(URL.createObjectURL(file));

    const formData = new FormData();
    formData.set("file", file);

    startTransition(async () => {
      const result = await uploadScreenshot(formData);
      if (result.error || !result.url) {
        setError(result.error ?? "Upload failed");
        return;
      }
      onUploaded(result.url);
    });
  }

  return (
    <div>
      <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
        Screenshot <span className="normal-case text-slate-muted/70">(optional)</span>
      </label>
      <div className="mt-1 flex items-center gap-4">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Product screenshot"
            className="h-20 w-20 rounded-md border border-sand-border object-cover"
          />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-md border border-dashed border-sand-border text-xs text-slate-muted">
            No image
          </div>
        )}
        <div>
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
      </div>
    </div>
  );
}
