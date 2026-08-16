import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createAppointment, listMyAppointments } from "@/lib/services/warehouse-appointments";

/** GET /api/v1/warehouse-appointments — Auth: Bearer <token>. Module 67 — Section 48. The caller's own appointments. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const appointments = await listMyAppointments(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(appointments);
}

/**
 * POST /api/v1/warehouse-appointments
 * Auth: Bearer <token>
 * Body: { appointmentType, scheduledAt, packageIds, deliveryDestinationType?, deliveryAddress?, notes? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.appointmentType || !body.scheduledAt || !Array.isArray(body.packageIds)) {
    return apiError("appointmentType, scheduledAt, and packageIds are required", 400, "invalid_request");
  }

  const { data, error } = await createAppointment(authResult.auth.supabase, authResult.auth.userId, body);
  if (error && !data) return apiError(error, 400);
  return apiSuccess(data, 201);
}
