"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { runDetectionAction } from "./actions";

export function DetectionButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function handleRun() {
    startTransition(async () => {
      const result = await runDetectionAction();
      setMessage(`${result.created} new exception${result.created !== 1 ? "s" : ""} created.`);
      router.refresh();
    });
  }

  return (
    <div className="mb-4 flex items-center gap-3">
      <button
        type="button"
        onClick={handleRun}
        disabled={isPending}
        className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Scanning..." : "Scan for unknown recipient / storage deadline exceptions"}
      </button>
      {message && <p className="text-xs text-slate-muted">{message}</p>}
    </div>
  );
}
