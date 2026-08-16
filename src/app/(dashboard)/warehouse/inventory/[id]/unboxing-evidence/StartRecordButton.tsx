"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { createRecordAction } from "./actions";

export function StartRecordButton({ packageId }: { packageId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleStart() {
    startTransition(async () => {
      await createRecordAction(packageId);
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleStart}
      disabled={isPending}
      className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
    >
      {isPending ? "Starting..." : "Start unboxing evidence collection"}
    </button>
  );
}
