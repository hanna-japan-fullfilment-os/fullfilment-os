"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createAppointmentAction } from "./actions";
import type { AppointmentType, LocalDeliveryDestinationType } from "@/lib/services/warehouse-appointments";

const DESTINATIONS: LocalDeliveryDestinationType[] = ["HOTEL", "AIRPORT", "TEMPORARY_RESIDENCE"];

export function NewAppointmentForm({ availablePackages }: { availablePackages: { id: string; merchant: string | null }[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [appointmentType, setAppointmentType] = useState<AppointmentType>("PICKUP");
  const [scheduledAt, setScheduledAt] = useState("");
  const [selectedPackages, setSelectedPackages] = useState<string[]>([]);
  const [destinationType, setDestinationType] = useState<LocalDeliveryDestinationType>("HOTEL");
  const [deliveryAddress, setDeliveryAddress] = useState("");

  function togglePackage(id: string) {
    setSelectedPackages((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!scheduledAt || selectedPackages.length === 0) {
      setError("Pick a date/time and at least one package");
      return;
    }
    startTransition(async () => {
      const result = await createAppointmentAction({
        appointmentType,
        scheduledAt: new Date(scheduledAt).toISOString(),
        packageIds: selectedPackages,
        deliveryDestinationType: appointmentType === "LOCAL_DELIVERY" ? destinationType : undefined,
        deliveryAddress: appointmentType === "LOCAL_DELIVERY" ? deliveryAddress : undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setSelectedPackages([]);
      setScheduledAt("");
      router.refresh();
    });
  }

  if (availablePackages.length === 0) {
    return <p className="text-sm text-slate-muted">No packages currently available to schedule.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <div className="flex gap-4">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="radio" checked={appointmentType === "PICKUP"} onChange={() => setAppointmentType("PICKUP")} className="accent-indigo" />
          Warehouse pickup
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="radio" checked={appointmentType === "LOCAL_DELIVERY"} onChange={() => setAppointmentType("LOCAL_DELIVERY")} className="accent-indigo" />
          Local Japan delivery
        </label>
      </div>

      <input
        type="datetime-local"
        value={scheduledAt}
        onChange={(e) => setScheduledAt(e.target.value)}
        className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />

      {appointmentType === "LOCAL_DELIVERY" && (
        <div className="flex gap-2">
          <select
            value={destinationType}
            onChange={(e) => setDestinationType(e.target.value as LocalDeliveryDestinationType)}
            className="rounded-md border border-sand-border bg-white px-2 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          >
            {DESTINATIONS.map((d) => (
              <option key={d} value={d}>
                {d.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Hotel name / address"
            className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      )}

      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Packages</p>
        {availablePackages.map((p) => (
          <label key={p.id} className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={selectedPackages.includes(p.id)} onChange={() => togglePackage(p.id)} className="accent-indigo" />
            {p.merchant ?? "Package"}
          </label>
        ))}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Requesting..." : "Request appointment"}
      </button>
    </form>
  );
}
