import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listUpcomingAppointmentsForStaff } from "@/lib/services/warehouse-appointments";

/** GET /api/v1/staff/warehouse-appointments — staff only. Every upcoming appointment. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const appointments = await listUpcomingAppointmentsForStaff(authResult.auth.supabase);
  return apiSuccess(appointments);
}
