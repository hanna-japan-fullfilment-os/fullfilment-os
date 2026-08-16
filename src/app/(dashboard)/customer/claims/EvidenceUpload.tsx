"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { uploadClaimEvidenceFile, addEvidence } from "./actions";

export function EvidenceUpload({ claimId }: { claimId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const formData = new FormData();
    formData.set("file", file);
    const fileType = file.type.startsWith("video") ? "video" : "photo";

    startTransition(async () => {
      const uploadResult = await uploadClaimEvidenceFile(formData);
      if (uploadResult.error || !uploadResult.url) {
        setError(uploadResult.error ?? "Upload failed");
        return;
      }
      const addResult = await addEvidence(claimId, uploadResult.url, fileType);
      if (addResult.error) {
        setError(addResult.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div>
      <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
        Add evidence
      </label>
      <input
        type="file"
        accept="image/*,video/*"
        onChange={handleFileChange}
        disabled={isPending}
        className="mt-1 text-sm text-ink file:mr-3 file:rounded-md file:border-0 file:bg-indigo file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-paper hover:file:bg-indigo-deep"
      />
      {isPending && <p className="mt-1 text-xs text-slate-muted">Uploading...</p>}
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
    </div>
  );
}
