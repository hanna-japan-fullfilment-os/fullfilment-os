import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { getDefaultWarehouseFacility } from "@/lib/warehouse-address";
import { FacilityForm } from "./FacilityForm";

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const facility = await getDefaultWarehouseFacility(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Settings"
        description="Your warehouse's own address — used as the FROM address on every shipping label, and shown to customers on their warehouse address page. Editing here takes effect immediately, no redeploy needed."
      />
      <FacilityForm facility={facility} />
    </div>
  );
}
