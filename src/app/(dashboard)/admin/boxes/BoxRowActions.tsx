"use client";

import { useState, useTransition } from "react";
import { setBoxActive, deleteBox } from "./actions";

export function BoxRowActions({ boxId, active }: { boxId: string; active: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggleActive() {
    setError(null);
    startTransition(async () => {
      const result = await setBoxActive(boxId, !active);
      if (result.error) setError(result.error);
    });
  }

  function handleDelete() {
    if (!confirm("Delete this box size? This can't be undone.")) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteBox(boxId);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex items-center justify-end gap-3">
      {error && <span className="text-xs text-vermilion">{error}</span>}
      <button
        type="button"
        onClick={toggleActive}
        disabled={isPending}
        className={`text-xs font-medium hover:underline disabled:opacity-50 ${
          active ? "text-vermilion" : "text-sage"
        }`}
      >
        {active ? "Deactivate" : "Activate"}
      </button>
      <button
        type="button"
        onClick={handleDelete}
        disabled={isPending}
        className="text-xs font-medium text-slate-muted hover:text-vermilion disabled:opacity-50"
      >
        Delete
      </button>
    </div>
  );
}
