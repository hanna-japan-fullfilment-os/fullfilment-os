"use client";

import { useTransition } from "react";
import { cancelIncomingPackage } from "../packages-actions";

export function CancelPackageButton({ packageId }: { packageId: string }) {
  const [isPending, startTransition] = useTransition();

  function handleCancel() {
    if (!confirm("Remove this tracking number? This can't be undone.")) return;
    startTransition(() => {
      cancelIncomingPackage(packageId);
    });
  }

  return (
    <button
      type="button"
      onClick={handleCancel}
      disabled={isPending}
      className="text-xs font-medium text-vermilion hover:underline disabled:opacity-50"
    >
      Remove
    </button>
  );
}
