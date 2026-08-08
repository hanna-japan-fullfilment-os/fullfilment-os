import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { BoxForm } from "../BoxForm";
import type { Box } from "@/lib/types";

export default async function EditBoxPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: box } = await supabase.from("boxes").select("*").eq("id", id).single<Box>();

  if (!box) {
    notFound();
  }

  return (
    <div>
      <PageHeader eyebrow="Admin" title={box.name} description="Edit this box size." />
      <BoxForm box={box} />
    </div>
  );
}
