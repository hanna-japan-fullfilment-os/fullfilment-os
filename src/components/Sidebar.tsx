"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserRole } from "@/lib/types";

interface NavItem {
  label: string;
  href: string;
}
interface NavGroup {
  groupLabel: string | null;
  items: NavItem[];
}

// Section 67's own recommended customer-facing structure — Discover,
// Shop, Orders, My Japan Warehouse, Consolidate, Ship, Track, Support,
// Hanna Wallet, My Profile. Every link that already existed is
// preserved exactly as-is; this only adds real grouping on top of
// what had grown into a single flat 39-item list. A few items don't
// map perfectly onto the document's own five-word category
// descriptions (Service Marketplace, Sustainability, Trust Center,
// Performance Credits, Loyalty) — placed under the closest genuine
// fit (Support and My Profile, both broad enough to honestly contain
// them) rather than forcing an eleventh category the document didn't
// ask for.
const CUSTOMER_NAV: NavGroup[] = [
  { groupLabel: null, items: [{ label: "Dashboard", href: "/customer" }] },
  {
    groupLabel: "Discover",
    items: [
      { label: "Discover", href: "/customer/discover" },
      { label: "Wishlist", href: "/customer/wishlist" },
      { label: "Marketplace", href: "/customer/marketplace" },
      { label: "Creator Collections", href: "/customer/creator" },
      { label: "Limited Releases", href: "/customer/limited-releases" },
    ],
  },
  {
    groupLabel: "Shop",
    items: [
      { label: "Personal Shopping", href: "/customer/shopping-requests" },
      { label: "AI Concierge", href: "/customer/concierge" },
      { label: "Sourcing Agent", href: "/customer/sourcing-requests" },
      { label: "Identify a Product", href: "/customer/identify" },
      { label: "Routine Shopping", href: "/customer/routines" },
      { label: "Subscriptions", href: "/customer/subscriptions" },
      { label: "Gift Concierge", href: "/customer/gifts" },
      { label: "Store-in-Japan Concierge", href: "/customer/store-visits" },
      { label: "Check a Listing", href: "/customer/listing-check" },
      { label: "Group Buys", href: "/customer/groups" },
      { label: "Community Group Buys", href: "/customer/group-buys" },
    ],
  },
  {
    groupLabel: "Orders",
    items: [
      { label: "Delay Notices", href: "/customer/delay-notices" },
      { label: "WhatsApp Concierge", href: "/customer/whatsapp-messages" },
    ],
  },
  {
    groupLabel: "My Japan Warehouse",
    items: [
      { label: "My Japan Warehouse", href: "/customer/warehouse" },
      { label: "Packages", href: "/customer/packages" },
      { label: "Warehouse Appointments", href: "/customer/appointments" },
      { label: "Service Marketplace", href: "/customer/services" },
    ],
  },
  {
    groupLabel: "Consolidate",
    items: [
      { label: "Consolidate", href: "/customer/consolidate" },
      { label: "Smart Box", href: "/customer/smart-box" },
      { label: "Sustainability", href: "/customer/sustainability" },
    ],
  },
  {
    groupLabel: "Ship",
    items: [
      { label: "Shipments", href: "/customer/shipments" },
      { label: "Cost Calculator", href: "/customer/cost-calculator" },
    ],
  },
  {
    groupLabel: "Support",
    items: [
      { label: "Claims", href: "/customer/claims" },
      { label: "Trust Center", href: "/customer/trust" },
      { label: "Our Commitments", href: "/customer/commitments" },
      { label: "Performance Credits", href: "/customer/credits" },
    ],
  },
  {
    groupLabel: "Hanna Wallet",
    items: [
      { label: "Hanna Wallet", href: "/customer/wallet" },
      { label: "Financial Ledger", href: "/customer/ledger" },
    ],
  },
  {
    groupLabel: "My Profile",
    items: [
      { label: "Profile", href: "/customer/profile" },
      { label: "Preferences", href: "/customer/preferences" },
      { label: "Notification Preferences", href: "/customer/notification-preferences" },
      { label: "Loyalty", href: "/customer/loyalty" },
      { label: "Business Accounts", href: "/customer/business" },
      { label: "Partners", href: "/customer/partners" },
    ],
  },
];

const WAREHOUSE_NAV: NavItem[] = [
    { label: "Receiving", href: "/warehouse" },
    { label: "Inventory", href: "/warehouse/inventory" },
    { label: "Inspection Queue", href: "/warehouse/inspection-queue" },
    { label: "Personal Shopping", href: "/warehouse/shopping-requests" },
    { label: "Channel Orders", href: "/warehouse/channel-orders/new" },
    { label: "Products", href: "/warehouse/products" },
    { label: "Packing", href: "/warehouse/packing" },
    { label: "Shipments", href: "/warehouse/shipments" },
    { label: "Claims", href: "/warehouse/claims" },
    { label: "Community Group Buys", href: "/warehouse/group-buys" },
    { label: "Identification Review", href: "/warehouse/identification-review" },
    { label: "Overdue Items", href: "/warehouse/overdue-items" },
    { label: "WhatsApp Conversations", href: "/warehouse/whatsapp-messages" },
    { label: "Human Handoffs", href: "/warehouse/handoffs" },
    { label: "Appointments", href: "/warehouse/appointments" },
    { label: "Store-in-Japan Requests", href: "/warehouse/store-visits" },
    { label: "Limited Releases", href: "/warehouse/limited-releases" },
    { label: "Exceptions", href: "/warehouse/exceptions" },
    { label: "Fraud Review", href: "/warehouse/fraud-review" },
    { label: "Service Marketplace", href: "/warehouse/services" },
    { label: "Performance Credits", href: "/warehouse/performance-credits" },
];

const ADMIN_NAV: NavItem[] = [
    { label: "Users", href: "/admin" },
    { label: "Warehouse Accounts", href: "/admin/warehouse-accounts" },
    { label: "Boxes", href: "/admin/boxes" },
    { label: "Shipping Rates", href: "/admin/shipping-rates" },
    { label: "Customs Thresholds", href: "/admin/customs-thresholds" },
    { label: "Landed-Cost Rules", href: "/admin/landed-cost-rules" },
    { label: "Collections", href: "/admin/collections" },
    { label: "Brazil Reference Prices", href: "/admin/brazil-reference-prices" },
    { label: "Cultural Explanation Cards", href: "/admin/cultural-cards" },
    { label: "White-Label Partners", href: "/admin/partners" },
    { label: "Prohibited Items", href: "/admin/prohibited-items" },
    { label: "API Keys", href: "/admin/api-keys" },
    { label: "Settings", href: "/admin/settings" },
    { label: "Analytics", href: "/admin/analytics" },
];

const NAV_BY_ROLE: Record<UserRole, NavGroup[]> = {
  CUSTOMER: CUSTOMER_NAV,
  WAREHOUSE: [{ groupLabel: null, items: WAREHOUSE_NAV }],
  ADMIN: [{ groupLabel: null, items: ADMIN_NAV }],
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
    <aside className="flex h-screen w-60 flex-col bg-ink px-4 py-6">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-8 px-2">
          <span className="stamp text-xs font-medium text-paper/80">HJ-OS</span>
          <p className="mt-3 font-[family-name:var(--font-display)] text-sm font-semibold text-paper">
            Hanna Japan
          </p>
          <p className="text-xs text-paper/50">Fulfillment OS</p>
        </div>

        <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-1">
          {items.map((group, groupIndex) => (
            <div key={group.groupLabel ?? groupIndex} className={groupIndex > 0 && group.groupLabel ? "mt-4" : undefined}>
              {group.groupLabel && (
                <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-paper/40">{group.groupLabel}</p>
              )}
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== `/${role.toLowerCase()}` && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block rounded-md px-3 py-2 text-sm transition ${
                      active
                        ? "bg-indigo text-paper font-medium"
                        : "text-paper/60 hover:bg-white/5 hover:text-paper"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-white/10 px-2 pt-4">
        <p className="truncate text-sm text-paper">{fullName}</p>
        <p className="text-xs text-paper/50">{ROLE_LABEL[role]}</p>
      </div>
    </aside>
  );
}
