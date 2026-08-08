"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserRole } from "@/lib/types";

const NAV_BY_ROLE: Record<UserRole, { label: string; href: string }[]> = {
  CUSTOMER: [
    { label: "Dashboard", href: "/customer" },
    { label: "My Japan Warehouse", href: "/customer/warehouse" },
    { label: "Packages", href: "/customer/packages" },
    { label: "Consolidate", href: "/customer/consolidate" },
    { label: "Shipments", href: "/customer/shipments" },
    { label: "Profile", href: "/customer/profile" },
  ],
  WAREHOUSE: [
    { label: "Receiving", href: "/warehouse" },
    { label: "Inventory", href: "/warehouse/inventory" },
    { label: "Channel Orders", href: "/warehouse/channel-orders/new" },
    { label: "Products", href: "/warehouse/products" },
    { label: "Packing", href: "/warehouse/packing" },
    { label: "Shipments", href: "/warehouse/shipments" },
  ],
  ADMIN: [
    { label: "Users", href: "/admin" },
    { label: "Warehouse Accounts", href: "/admin/warehouse-accounts" },
    { label: "Boxes", href: "/admin/boxes" },
    { label: "Shipping Rates", href: "/admin/shipping-rates" },
    { label: "Customs Thresholds", href: "/admin/customs-thresholds" },
    { label: "Prohibited Items", href: "/admin/prohibited-items" },
    { label: "API Keys", href: "/admin/api-keys" },
    { label: "Settings", href: "/admin/settings" },
    { label: "Analytics", href: "/admin/analytics" },
  ],
};

const ROLE_LABEL: Record<UserRole, string> = {
  CUSTOMER: "Customer",
  WAREHOUSE: "Warehouse Staff",
  ADMIN: "Administrator",
};

export function Sidebar({ role, fullName }: { role: UserRole; fullName: string }) {
  const pathname = usePathname();
  const items = NAV_BY_ROLE[role];

  return (
    <aside className="flex h-screen w-60 flex-col justify-between bg-ink px-4 py-6">
      <div>
        <div className="mb-8 px-2">
          <span className="stamp text-xs font-medium text-paper/80">HJ-OS</span>
          <p className="mt-3 font-[family-name:var(--font-display)] text-sm font-semibold text-paper">
            Hanna Japan
          </p>
          <p className="text-xs text-paper/50">Fulfillment OS</p>
        </div>

        <nav className="flex flex-col gap-1">
          {items.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== `/${role.toLowerCase()}` && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-2 text-sm transition ${
                  active
                    ? "bg-indigo text-paper font-medium"
                    : "text-paper/60 hover:bg-white/5 hover:text-paper"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 px-2 pt-4">
        <p className="truncate text-sm text-paper">{fullName}</p>
        <p className="text-xs text-paper/50">{ROLE_LABEL[role]}</p>
      </div>
    </aside>
  );
}
