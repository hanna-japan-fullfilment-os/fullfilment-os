import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { GroupDetailView } from "./GroupDetailView";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: group } = await supabase.from("consolidation_groups").select("*").eq("id", id).single();

  if (!group) {
    notFound();
  }

  const isAdmin = group.admin_customer_id === user!.id;

  const { data: ownPackages } = await supabase
    .from("packages")
    .select("id, merchant, description")
    .eq("customer_id", user!.id)
    .eq("status", "STORED");

  return (
    <div>
      <PageHeader
        eyebrow="Shared Consolidation"
        title={group.name}
        description={`Cost split: ${group.cost_allocation_method.replace(/_/g, " ").toLowerCase()}`}
      />
      <GroupDetailView groupId={group.id} isAdmin={isAdmin} ownPackages={ownPackages ?? []} />
    </div>
  );
}
