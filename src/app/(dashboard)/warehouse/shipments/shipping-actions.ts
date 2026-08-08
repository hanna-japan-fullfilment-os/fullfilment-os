"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as notificationsService from "@/lib/services/notifications";
import * as printJobsService from "@/lib/services/print-jobs";
import type { PrintDocumentType, PrintJob } from "@/lib/types";

async function requireStaff() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Not signed in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["WAREHOUSE", "ADMIN"].includes(profile.role)) {
    throw new Error("Staff access required");
  }

  return { supabase, userId: user.id };
}

export async function sendShipmentNotification(
  shipmentId: string,
  event: notificationsService.NotificationEvent
): Promise<{ error: string | null; mocked: boolean }> {
  const { supabase } = await requireStaff();
  return notificationsService.sendShipmentNotification(supabase, shipmentId, event);
}

export async function markShipmentShipped(shipmentId: string): Promise<{ error: string | null }> {
  const { supabase } = await requireStaff();
  const result = await notificationsService.markShipmentShipped(supabase, shipmentId);
  if (!result.error) {
    revalidatePath(`/warehouse/shipments/${shipmentId}`);
    revalidatePath("/warehouse/shipments");
    revalidatePath("/customer/shipments");
  }
  return result;
}

export async function markShipmentDelivered(shipmentId: string): Promise<{ error: string | null }> {
  const { supabase } = await requireStaff();
  const result = await notificationsService.markShipmentDelivered(supabase, shipmentId);
  if (!result.error) {
    revalidatePath(`/warehouse/shipments/${shipmentId}`);
    revalidatePath("/warehouse/shipments");
    revalidatePath("/customer/shipments");
  }
  return result;
}

// Print queue. See /local-print-agent for the standalone script that
// actually turns a PENDING job into a physical printout — this app can
// only enqueue the job and show its status, it cannot reach a printer
// on a warehouse LAN by itself.

export async function enqueuePrintJob(
  shipmentId: string,
  documentType: PrintDocumentType
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireStaff();
  const result = await printJobsService.enqueuePrintJob(supabase, userId, shipmentId, documentType);
  if (!result.error) revalidatePath(`/warehouse/shipments/${shipmentId}`);
  return result;
}

export async function getPrintJobsForShipment(shipmentId: string): Promise<PrintJob[]> {
  const { supabase } = await requireStaff();
  return printJobsService.getPrintJobsForShipment(supabase, shipmentId);
}
