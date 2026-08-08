"use client";

import type { PackageStatus } from "@/lib/types";

const STATUS_OPTIONS: { value: PackageStatus; label: string }[] = [
  { value: "EXPECTED", label: "Expected" },
  { value: "ARRIVED", label: "Arrived" },
  { value: "INSPECTION", label: "Inspection" },
  { value: "STORED", label: "In storage" },
  { value: "CONSOLIDATING", label: "Consolidating" },
  { value: "READY_TO_SHIP", label: "Ready to ship" },
  { value: "SHIPPED", label: "Shipped" },
];

export function StatusSelect({
  value,
  onChange,
}: {
  value: PackageStatus;
  onChange: (status: PackageStatus) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as PackageStatus)}
      className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
    >
      {STATUS_OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
