import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";

/**
 * POST /api/v1/packages/:id/photo
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: multipart/form-data with a "file" field
 *
 * This is what a warehouse tablet/scanner app calls when staff
 * photograph a package on arrival — same storage bucket and RLS as the
 * web app's receiving flow (Module 4), just reachable over HTTP instead
 * of a Next.js Server Action.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file || file.size === 0) {
    return apiError("No file provided in the 'file' field", 400, "missing_file");
  }

  const extension = file.name.split(".").pop() ?? "jpg";
  const path = `${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await authResult.auth.supabase.storage
    .from("package-photos")
    .upload(path, file, { contentType: file.type });

  if (uploadError) return apiError(uploadError.message, 500);

  const { data: urlData } = authResult.auth.supabase.storage.from("package-photos").getPublicUrl(path);

  const { error: updateError } = await authResult.auth.supabase
    .from("packages")
    .update({ photo_url: urlData.publicUrl })
    .eq("id", id);

  if (updateError) return apiError(updateError.message, 400);

  return apiSuccess({ photoUrl: urlData.publicUrl });
}
