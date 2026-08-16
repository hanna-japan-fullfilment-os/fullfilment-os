"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { openEntriesAction, runDrawingAction } from "./actions";
import type { LimitedRelease } from "@/lib/services/limited-releases";

export function ReleaseRow({ release }: { release: LimitedRelease }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function run(fn: () => Promise<{ error: string | null }>) {
    startTransition(async () => {
      await fn();
      router.refresh();
    });
  }

  return (
    <div className="flex items-center justify-between rounded-md border border-sand-border bg-white/60 p-3">
      <div>
        <p className="text-sm text-ink">{release.product_name}</p>
        <p className="text-xs text-slate-muted">
          {release.quantity_available} available · ¥{release.price_jpy.toLocaleString()}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{release.status}</span>
        {release.status === "UPCOMING" && (
          <button
            type="button"
            onClick={() => run(() => openEntriesAction(release.id))}
            disabled={isPending}
            className="rounded-md bg-indigo px-3 py-1 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
          >
            Open entries
          </button>
        )}
        {release.status === "ENTRY_OPEN" && (
          <button
            type="button"
            onClick={() => run(() => runDrawingAction(release.id))}
            disabled={isPending}
            className="rounded-md bg-sage px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
          >
            Run drawing
          </button>
        )}
      </div>
    </div>
  );
}
