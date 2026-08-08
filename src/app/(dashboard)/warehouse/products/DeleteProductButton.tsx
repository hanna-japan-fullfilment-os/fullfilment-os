"use client";

import { useState, useTransition } from "react";
import { deleteProduct } from "./actions";

export function DeleteProductButton({ productId }: { productId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    if (!confirm("Delete this product? Packages already linked to it will just lose the link.")) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteProduct(productId);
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
