import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/Sidebar";
import { logout } from "../auth-actions";
import type { Profile } from "@/lib/types";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (!profile) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen bg-paper">
      <Sidebar role={profile.role} fullName={profile.full_name || profile.email} />

      <div className="flex-1">
        <header className="flex items-center justify-end border-b border-sand-border bg-white/60 px-8 py-3">
          <form action={logout}>
            <button
              type="submit"
              className="text-sm text-slate-muted transition hover:text-vermilion"
            >
              Sign out
            </button>
          </form>
        </header>

        <main className="px-8 py-8">{children}</main>
      </div>
    </div>
  );
}
