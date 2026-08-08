import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { ProfileForm } from "./ProfileForm";
import type { Profile } from "@/lib/types";

export default async function CustomerProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user!.id)
    .single<Profile>();

  if (!profile) {
    return null;
  }

  return (
    <div>
      <PageHeader eyebrow="Account" title="Profile" description="Your contact and shipping details." />
      <ProfileForm profile={profile} />
    </div>
  );
}
