import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getAllPreferences, setPreference } from "@/lib/services/notification-preferences";

/** GET /api/v1/notification-preferences — Auth: Bearer <token>. Module 55 — Section 36. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const preferences = await getAllPreferences(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(preferences);
}

/**
 * PATCH /api/v1/notification-preferences
 * Auth: Bearer <token>
 * Body: { eventType, whatsappEnabled?, emailEnabled?, smsEnabled?, appEnabled?, dashboardOnly? }
 */
export async function PATCH(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.eventType) return apiError("eventType is required", 400, "invalid_request");

  const { error } = await setPreference(authResult.auth.supabase, authResult.auth.userId, body.eventType, {
    whatsapp_enabled: body.whatsappEnabled,
    email_enabled: body.emailEnabled,
    sms_enabled: body.smsEnabled,
    app_enabled: body.appEnabled,
    dashboard_only: body.dashboardOnly,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
