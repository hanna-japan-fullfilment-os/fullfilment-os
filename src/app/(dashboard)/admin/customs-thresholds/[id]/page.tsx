import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { ThresholdForm } from "../ThresholdForm";
import type { CustomsFormThreshold } from "@/lib/types";

export default async function EditThresholdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: threshold } = await supabase
    .from("customs_form_thresholds")
    .select("*")
    .eq("id", id)
    .single<CustomsFormThreshold>();

  if (!threshold) {
    notFound();
  }

  return (
    <div>
      <PageHeader eyebrow="Admin" title={threshold.destination_country} description="Edit this threshold." />
      <ThresholdForm threshold={threshold} />
    </div>
  );
}
