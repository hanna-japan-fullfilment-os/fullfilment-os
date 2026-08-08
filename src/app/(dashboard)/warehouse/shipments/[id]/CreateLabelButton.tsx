"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createShippingLabel } from "../label-actions";

export function CreateLabelButton({ shipmentId }: { shipmentId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleCreate() {
    setError(null);
    startTransition(async () => {
      const result = await createShippingLabel(shipmentId);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div>
      {error && <p className="mb-2 max-w-md text-sm text-vermilion">{error}</p>}
      <button
        type="button"
        onClick={handleCreate}
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating label..." : "Create shipping label"}
      </button>
    </div>
  );
}
