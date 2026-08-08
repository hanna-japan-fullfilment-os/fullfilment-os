"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelConsolidation } from "../consolidation-actions";

export function CancelJobButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleCancel() {
    if (!confirm("Cancel this consolidation request? Packages will go back to storage.")) return;
    setError(null);
    startTransition(async () => {
      const result = await cancelConsolidation(jobId);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="text-right">
      <button
        type="button"
        onClick={handleCancel}
        disabled={isPending}
        className="text-xs font-medium text-vermilion hover:underline disabled:opacity-50"
      >
        Cancel
      </button>
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
    </div>
  );
}
