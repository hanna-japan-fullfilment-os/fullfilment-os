"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setEvidenceItemAction, completeRecordAction } from "./actions";
import { UNBOXING_EVIDENCE_TYPES, type UnboxingEvidenceItem, type UnboxingEvidenceType } from "@/lib/services/unboxing-evidence";

const LABELS: Record<string, string> = {
  PACKAGE_CONDITION_BEFORE_OPENING: "Package condition before opening",
  SHIPPING_LABEL: "Shipping label",
  CONTINUOUS_OPENING_VIDEO: "Continuous opening video",
  CONTENTS: "Contents",
  SERIAL_NUMBERS: "Serial numbers",
  VISIBLE_DAMAGE: "Visible damage",
  ACCESSORIES: "Accessories",
  PACKING_SLIP: "Packing slip",
};

export function EvidenceChecklist({
  packageId,
  recordId,
  existingItems,
  status,
}: {
  packageId: string;
  recordId: string;
  existingItems: UnboxingEvidenceItem[];
  status: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const byType = new Map(existingItems.map((i) => [i.evidence_type, i]));
  const [drafts, setDrafts] = useState<Record<string, { mediaUrl: string; notes: string }>>({});

  function handleSave(evidenceType: UnboxingEvidenceType) {
    const draft = drafts[evidenceType] ?? { mediaUrl: byType.get(evidenceType)?.media_url ?? "", notes: byType.get(evidenceType)?.notes ?? "" };
    startTransition(async () => {
      await setEvidenceItemAction(packageId, recordId, evidenceType, draft);
      router.refresh();
    });
  }

  function handleComplete() {
    startTransition(async () => {
      await completeRecordAction(packageId, recordId);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {UNBOXING_EVIDENCE_TYPES.map((type) => {
        const existing = byType.get(type);
        const draft = drafts[type] ?? { mediaUrl: existing?.media_url ?? "", notes: existing?.notes ?? "" };
        return (
          <div key={type} className={`rounded-md border p-3 ${existing?.media_url ? "border-sage/40 bg-sage/5" : "border-sand-border bg-white/60"}`}>
            <p className="text-sm font-medium text-ink">{LABELS[type]}</p>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={draft.mediaUrl}
                onChange={(e) => setDrafts({ ...drafts, [type]: { ...draft, mediaUrl: e.target.value } })}
                placeholder="Media URL"
                className="flex-1 rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
              <input
                type="text"
                value={draft.notes}
                onChange={(e) => setDrafts({ ...drafts, [type]: { ...draft, notes: e.target.value } })}
                placeholder="Notes"
                className="flex-1 rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
              <button
                type="button"
                onClick={() => handleSave(type)}
                disabled={isPending}
                className="rounded-md bg-indigo px-3 py-1 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        );
      })}

      {status !== "COMPLETE" && (
        <button
          type="button"
          onClick={handleComplete}
          disabled={isPending}
          className="rounded-md bg-sage px-4 py-2 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-50"
        >
          Mark evidence collection complete
        </button>
      )}
    </div>
  );
}
