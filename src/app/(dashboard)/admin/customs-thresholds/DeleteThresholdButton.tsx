"use client";

import { useState, useTransition } from "react";
import { deleteThreshold } from "./actions";

export function DeleteThresholdButton({ id, isDefault }: { id: string; isDefault: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    if (isDefault) return;
    if (!confirm("Delete this threshold?")) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteThreshold(id);
      if (result.error) setError(result.error);
    });
  }

  if (isDefault) {
    return <span className="text-xs text-slate-muted/60">fallback — can&apos;t delete</span>;
  }

  return (
    <div className="text-right">
      <button
        type="button"
        onClick={handleDelete}
        disabled={isPending}
        className="text-xs font-medium text-slate-muted hover:text-vermilion disabled:opacity-50"
      >
        Delete
      </button>
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
    </div>
  );
}
