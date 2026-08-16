"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startRoutineAction } from "./actions";

export function StartRoutineButton({ templateId, defaultName }: { templateId: string; defaultName: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleStart() {
    setError(null);
    startTransition(async () => {
      const result = await startRoutineAction(templateId, defaultName);
      if (result.error && !result.routineId) {
        setError(result.error);
        return;
      }
      if (result.routineId) {
        router.push(`/customer/routines/${result.routineId}`);
      }
    });
  }

  return (
    <div>
      {error && <p className="mb-1 text-xs text-vermilion">{error}</p>}
      <button
        type="button"
        onClick={handleStart}
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Starting..." : "Start this routine"}
      </button>
    </div>
  );
}
