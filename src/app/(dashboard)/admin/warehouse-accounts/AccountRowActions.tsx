"use client";

import { useState, useTransition } from "react";
import { setWarehouseAccountStatus, regenerateCode } from "./actions";
import type { WarehouseAccountStatus } from "@/lib/types";

export function AccountRowActions({
  userId,
  status,
}: {
  userId: string;
  status: WarehouseAccountStatus;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggleStatus() {
    setError(null);
    startTransition(async () => {
      const result = await setWarehouseAccountStatus(
        userId,
        status === "ACTIVE" ? "DISABLED" : "ACTIVE"
      );
      if (result.error) setError(result.error);
    });
  }

  function handleRegenerate() {
    if (!confirm("Issue a new warehouse code for this customer? The old code will stop working.")) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await regenerateCode(userId);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex items-center justify-end gap-3">
      {error && <span className="text-xs text-vermilion">{error}</span>}
      <button
        type="button"
        onClick={handleRegenerate}
        disabled={isPending}
        className="text-xs font-medium text-indigo hover:underline disabled:opacity-50"
      >
        Regenerate code
      </button>
      <button
        type="button"
        onClick={toggleStatus}
        disabled={isPending}
        className={`text-xs font-medium hover:underline disabled:opacity-50 ${
          status === "ACTIVE" ? "text-vermilion" : "text-sage"
        }`}
      >
        {status === "ACTIVE" ? "Disable" : "Re-enable"}
      </button>
    </div>
  );
}
