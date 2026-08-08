"use client";

import { useState, useTransition } from "react";
import { updateUserRole } from "./actions";
import type { UserRole } from "@/lib/types";

const ROLES: UserRole[] = ["CUSTOMER", "WAREHOUSE", "ADMIN"];

export function RoleSelect({ userId, currentRole }: { userId: string; currentRole: UserRole }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(role: UserRole) {
    if (role === currentRole) return;
    if (!confirm(`Change this user's role to ${role}?`)) return;
    setError(null);
    startTransition(async () => {
      const result = await updateUserRole(userId, role);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div>
      <select
        defaultValue={currentRole}
        onChange={(e) => handleChange(e.target.value as UserRole)}
        disabled={isPending}
        className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo disabled:opacity-50"
      >
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
    </div>
  );
}
