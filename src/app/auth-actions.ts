"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const ROLE_HOME: Record<string, string> = {
  CUSTOMER: "/customer",
  WAREHOUSE: "/warehouse",
  ADMIN: "/admin",
};

export async function login(formData: FormData) {
  const supabase = await createClient();

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    redirect(`/login?error=${encodeURIComponent(error?.message ?? "Could not sign in")}`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  redirect(ROLE_HOME[profile?.role ?? "CUSTOMER"]);
}

export async function register(formData: FormData) {
  const supabase = await createClient();

  const fullName = String(formData.get("full_name") ?? "");
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const country = String(formData.get("country") ?? "");

  // Registration always creates a CUSTOMER account. Staff accounts are
  // created by an admin, never through public signup (see Module 1 spec
  // and profiles RLS policies).
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
    },
  });

  if (error || !data.user) {
    redirect(`/register?error=${encodeURIComponent(error?.message ?? "Could not create account")}`);
  }

  if (country && data.user) {
    await supabase
      .from("profiles")
      .update({ country })
      .eq("id", data.user.id);
  }

  // If email confirmation is enabled on the Supabase project, there is
  // no session yet — send the person to login instead of a dashboard.
  if (!data.session) {
    redirect("/login?message=Check your email to confirm your account");
  }

  redirect("/customer");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
