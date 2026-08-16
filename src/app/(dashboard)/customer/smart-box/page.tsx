import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { SmartBoxView } from "./SmartBoxView";
import { WaitOrShipCard } from "./WaitOrShipCard";
import { getSmartBoxPlan } from "@/lib/services/smart-box";
import { getWaitOrShipRecommendation } from "@/lib/services/wait-or-ship";

export default async function SmartBoxPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [plan, waitOrShip] = await Promise.all([
    getSmartBoxPlan(supabase, user!.id),
    getWaitOrShipRecommendation(supabase, user!.id),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Hanna Smart Box"
        title="What's the best way to send everything in my warehouse?"
        description="One answer, combining consolidation, restrictions, and pricing — not three separate tools."
      />
      <div className="mb-6">
        <WaitOrShipCard result={waitOrShip} />
      </div>
      <SmartBoxView plan={plan} />
    </div>
  );
}
