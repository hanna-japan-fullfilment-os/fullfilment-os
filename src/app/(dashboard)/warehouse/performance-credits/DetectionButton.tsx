"use client";

import { useState, useTransition } from "react";
import { runDetectionAction } from "./actions";

export function DetectionButton() {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function handleRun() {
    startTransition(async () => {
      const result = await runDetectionAction();
      setMessage(`${result.issued} new credit${result.issued !== 1 ? "s" : ""} issued.`);
    });
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={handleRun}
        disabled={isPending}
        className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Scanning..." : "Scan for missed commitments"}
      </button>
      {message && <p className="text-xs text-slate-muted">{message}</p>}
    </div>
  );
}
