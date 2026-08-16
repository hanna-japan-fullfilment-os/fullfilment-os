"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { resolveHandoffAction } from "../actions";

export function ResolveButton({ handoffId }: { handoffId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleResolve() {
    startTransition(async () => {
      await resolveHandoffAction(handoffId);
      router.push("/warehouse/handoffs");
    });
  }

  return (
    <button
      type="button"
      onClick={handleResolve}
      disabled={isPending}
      className="rounded-md bg-sage px-4 py-2 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-50"
    >
      {isPending ? "Resolving..." : "Mark resolved"}
    </button>
  );
}
