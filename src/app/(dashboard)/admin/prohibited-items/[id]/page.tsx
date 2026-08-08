import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { ProhibitedItemForm } from "../ProhibitedItemForm";
import type { ProhibitedItem } from "@/lib/types";

export default async function EditProhibitedItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: item } = await supabase
    .from("prohibited_items")
    .select("*")
    .eq("id", id)
    .single<ProhibitedItem>();

  if (!item) {
    notFound();
  }

  return (
    <div>
      <PageHeader eyebrow="Admin" title={item.destination_country} description="Edit this rule." />
      <ProhibitedItemForm item={item} />
    </div>
  );
}
