"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { buildCustomsDeclaration } from "../actions";

export function GenerateDeclarationButton({
  shipmentId,
  hasExisting,
}: {
  shipmentId: string;
  hasExisting: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleGenerate() {
    setError(null);
    startTransition(async () => {
      const result = await buildCustomsDeclaration(shipmentId);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div>
      {error && <p className="mb-2 text-sm text-vermilion">{error}</p>}
      <button
        type="button"
        onClick={handleGenerate}
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Generating..." : hasExisting ? "Regenerate declaration" : "Generate customs declaration"}
      </button>
    </div>
  );
}
