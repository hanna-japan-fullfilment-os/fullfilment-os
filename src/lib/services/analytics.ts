import type { SupabaseClient } from "@supabase/supabase-js";
import type { PackageStatus, ShipmentStatus } from "@/lib/types";

export interface AnalyticsSummary {
  totalCustomers: number;
  totalStaff: number;
  packagesByStatus: Record<PackageStatus, number>;
  activeConsolidationJobs: number;
  shipmentsByStatus: Record<ShipmentStatus, number>;
  totalRevenueJpy: number;
  shipmentsThisMonth: number;
  revenueThisMonthJpy: number;
}

const PACKAGE_STATUSES: PackageStatus[] = [
  "EXPECTED",
  "ARRIVED",
  "INSPECTION",
  "STORED",
  "CONSOLIDATING",
  "READY_TO_SHIP",
  "SHIPPED",
];

const SHIPMENT_STATUSES: ShipmentStatus[] = ["PENDING_PAYMENT", "PAID", "LABEL_CREATED", "SHIPPED", "DELIVERED"];

/**
 * Real aggregate queries, not a mock — this is what replaced the
 * permanently-empty /admin/analytics placeholder that had existed since
 * Module 1. Kept deliberately simple (counts and sums, no charting
 * library, no time-series breakdowns beyond "this month") since that's
 * genuinely what an admin needs first: is anything actually moving
 * through the system, and how much revenue has it produced. More
 * sophisticated reporting is a real next step, not something to fake
 * with placeholder numbers.
 */
export async function getAnalyticsSummary(supabase: SupabaseClient): Promise<AnalyticsSummary> {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [
    { count: totalCustomers },
    { count: totalStaff },
    { data: packages },
    { count: activeConsolidationJobs },
    { data: shipments },
    { data: shipmentsThisMonthRows },
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "CUSTOMER"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).in("role", ["WAREHOUSE", "ADMIN"]),
    supabase.from("packages").select("status"),
    supabase
      .from("consolidation_jobs")
      .select("id", { count: "exact", head: true })
      .in("status", ["REQUESTED", "PACKING", "PACKED"]),
    supabase.from("shipments").select("status, price_jpy"),
    supabase
      .from("shipments")
      .select("price_jpy")
      .neq("status", "PENDING_PAYMENT")
      .gte("created_at", startOfMonth.toISOString()),
  ]);

  const packagesByStatus = Object.fromEntries(PACKAGE_STATUSES.map((s) => [s, 0])) as Record<
    PackageStatus,
    number
  >;
  for (const p of packages ?? []) {
    packagesByStatus[p.status as PackageStatus] = (packagesByStatus[p.status as PackageStatus] ?? 0) + 1;
  }

  const shipmentsByStatus = Object.fromEntries(SHIPMENT_STATUSES.map((s) => [s, 0])) as Record<
    ShipmentStatus,
    number
  >;
  let totalRevenueJpy = 0;
  for (const s of shipments ?? []) {
    shipmentsByStatus[s.status as ShipmentStatus] = (shipmentsByStatus[s.status as ShipmentStatus] ?? 0) + 1;
    if (s.status !== "PENDING_PAYMENT") totalRevenueJpy += s.price_jpy;
  }

  const revenueThisMonthJpy = (shipmentsThisMonthRows ?? []).reduce((sum, s) => sum + s.price_jpy, 0);

  return {
    totalCustomers: totalCustomers ?? 0,
    totalStaff: totalStaff ?? 0,
    packagesByStatus,
    activeConsolidationJobs: activeConsolidationJobs ?? 0,
    shipmentsByStatus,
    totalRevenueJpy,
    shipmentsThisMonth: shipmentsThisMonthRows?.length ?? 0,
    revenueThisMonthJpy,
  };
}
