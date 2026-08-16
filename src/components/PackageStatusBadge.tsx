import type { PackageStatus } from "@/lib/types";

const STATUS_STYLE: Record<PackageStatus, { label: string; className: string }> = {
  EXPECTED: { label: "Expected", className: "text-slate-muted bg-slate-muted/10" },
  ARRIVED: { label: "Arrived", className: "text-indigo bg-indigo/10" },
  INSPECTION: { label: "Inspection", className: "text-indigo bg-indigo/10" },
  STORED: { label: "In storage", className: "text-sage bg-sage/10" },
  CONSOLIDATING: { label: "Consolidating", className: "text-vermilion bg-vermilion/10" },
  READY_TO_SHIP: { label: "Ready to ship", className: "text-vermilion bg-vermilion/10" },
  SHIPPED: { label: "Shipped", className: "text-ink bg-ink/10" },
  PICKED_UP_LOCALLY: { label: "Picked up in Japan", className: "text-sage bg-sage/10" },
  OUT_FOR_SERVICE: { label: "Out for service", className: "text-indigo bg-indigo/10" },
};

export function PackageStatusBadge({ status }: { status: PackageStatus }) {
  const { label, className } = STATUS_STYLE[status];
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>
      {label}
    </span>
  );
}
