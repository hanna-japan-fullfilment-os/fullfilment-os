"use client";

import { useState, useTransition } from "react";
import { deleteProhibitedItem } from "./actions";

export function DeleteProhibitedItemButton({ id }: { id: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    if (!confirm("Delete this rule? Future customs declarations will no longer check for it.")) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteProhibitedItem(id);
      if (result.error) setError(result.error);
    });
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
