"use client";

import { useState, useTransition } from "react";
import { revokeApiKey } from "./actions";

export function RevokeKeyButton({ keyId }: { keyId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleRevoke() {
    if (!confirm("Revoke this API key? Any integration using it will stop working immediately.")) return;
    setError(null);
    startTransition(async () => {
      const result = await revokeApiKey(keyId);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="text-right">
      <button
        type="button"
        onClick={handleRevoke}
        disabled={isPending}
        className="text-xs font-medium text-vermilion hover:underline disabled:opacity-50"
      >
        Revoke
      </button>
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
    </div>
  );
}
