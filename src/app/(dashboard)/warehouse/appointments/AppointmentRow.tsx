"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmAppointmentAction, completeAppointmentAction } from "./actions";
import type { WarehouseAppointment } from "@/lib/services/warehouse-appointments";

export function AppointmentRow({ appointment }: { appointment: WarehouseAppointment & { customerName: string } }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [verificationMethod, setVerificationMethod] = useState("");
  const [showComplete, setShowComplete] = useState(false);

  function handleConfirm() {
    startTransition(async () => {
      await confirmAppointmentAction(appointment.id);
      router.refresh();
    });
  }

  function handleComplete() {
    if (!verificationMethod.trim()) return;
    startTransition(async () => {
      await completeAppointmentAction(appointment.id, verificationMethod);
      router.refresh();
    });
  }

  return (
    <div className="rounded-md border border-sand-border bg-white/60 p-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-ink">
            {appointment.customerName} — {appointment.appointment_type === "PICKUP" ? "Pickup" : `Local delivery (${appointment.delivery_destination_type})`}
          </p>
          <p className="text-xs text-slate-muted">{new Date(appointment.scheduled_at).toLocaleString()}</p>
        </div>
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{appointment.status}</span>
      </div>

      <div className="mt-2 flex gap-2">
        {appointment.status === "REQUESTED" && (
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isPending}
            className="rounded-md bg-indigo px-3 py-1 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
          >
            Confirm
          </button>
        )}
        {(appointment.status === "REQUESTED" || appointment.status === "CONFIRMED") &&
          (showComplete ? (
            <div className="flex gap-1">
              <input
                type="text"
                value={verificationMethod}
                onChange={(e) => setVerificationMethod(e.target.value)}
                placeholder="Verification method (e.g. passport)"
                className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
              <button
                type="button"
                onClick={handleComplete}
                disabled={isPending}
                className="rounded-md bg-sage px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
              >
                Confirm identity & complete
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setShowComplete(true)} className="text-xs text-indigo hover:underline">
              Mark completed
            </button>
          ))}
      </div>
    </div>
  );
}
