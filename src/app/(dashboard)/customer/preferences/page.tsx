import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { PreferencesForm } from "./PreferencesForm";
import { getMemory } from "@/lib/services/customer-service-memory";

export default async function PreferencesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const memory = await getMemory(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Preferences"
        title="What Hanna should remember about you"
        description="Standing preferences that apply across every future package and shipment — not a one-off instruction for a single item. You can change these at any time."
      />
      <PreferencesForm memory={memory} />
    </div>
  );
}
