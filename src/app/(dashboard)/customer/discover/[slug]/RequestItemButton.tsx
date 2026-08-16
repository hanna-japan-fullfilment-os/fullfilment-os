"use client";

import { useState, useTransition } from "react";
import { requestCollectionItemAction } from "./actions";

export function RequestItemButton({ collectionId, itemName, productUrl }: { collectionId: string; itemName: string; productUrl?: string }) {
  const [isPending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleRequest() {
    setError(null);
    startTransition(async () => {
      const result = await requestCollectionItemAction(collectionId, itemName, productUrl);
      if (result.error) {
        setError(result.error);
        return;
      }
      setDone(true);
    });
  }

  if (done) return <p className="mt-2 text-xs text-sage">Requested — check your dashboard.</p>;

  return (
    <div>
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
      <button
        type="button"
        onClick={handleRequest}
        disabled={isPending}
        className="mt-2 rounded-md bg-indigo px-3 py-1 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Requesting..." : "Request this via Hanna"}
      </button>
    </div>
  );
}
