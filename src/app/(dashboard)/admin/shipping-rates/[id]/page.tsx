import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { RateForm } from "../RateForm";
import type { ShippingRate } from "@/lib/types";

export default async function EditRatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: rate } = await supabase.from("shipping_rates").select("*").eq("id", id).single<ShippingRate>();

  if (!rate) {
    notFound();
  }

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title={`${rate.carrier.replace(/_/g, " ")} · ${rate.destination_country}`}
        description="Edit this rate tier."
      />
      <RateForm rate={rate} />
    </div>
  );
}
