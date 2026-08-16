"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setPreferenceAction } from "./actions";
import type { NotificationEventType } from "@/lib/services/notification-preferences";

export function PreferenceToggle({
  eventType,
  field,
  checked,
}: {
  eventType: NotificationEventType;
  field: "whatsapp_enabled" | "email_enabled" | "dashboard_only";
  checked: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    startTransition(async () => {
      await setPreferenceAction(eventType, { [field]: e.target.checked });
      router.refresh();
    });
  }

  return <input type="checkbox" defaultChecked={checked} onChange={handleChange} disabled={isPending} className="h-4 w-4 accent-indigo" />;
}
