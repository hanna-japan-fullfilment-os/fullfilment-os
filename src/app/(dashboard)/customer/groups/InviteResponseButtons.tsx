"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { respondToInviteAction } from "./actions";

export function InviteResponseButtons({ memberRowId }: { memberRowId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function respond(accept: boolean) {
    startTransition(async () => {
      await respondToInviteAction(memberRowId, accept);
      router.refresh();
    });
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => respond(true)}
        disabled={isPending}
        className="rounded-md bg-sage px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
      >
        Accept
      </button>
      <button
        type="button"
        onClick={() => respond(false)}
        disabled={isPending}
        className="rounded-md border border-sand-border px-3 py-1 text-xs font-medium text-ink hover:border-vermilion disabled:opacity-50"
      >
        Decline
      </button>
    </div>
  );
}
