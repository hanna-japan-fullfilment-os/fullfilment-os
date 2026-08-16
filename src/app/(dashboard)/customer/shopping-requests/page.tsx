import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { RequestCard } from "./RequestCard";
import type { PersonalShoppingRequest, Quotation } from "@/lib/types";
import type { SellerRiskAssessment } from "@/lib/services/seller-risk";

export default async function ShoppingRequestsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: requests } = await supabase
    .from("personal_shopping_requests")
    .select("*, quotations(*), seller_risk_assessments(*)")
    .eq("customer_id", user!.id)
    .order("created_at", { ascending: false })
    .returns<(PersonalShoppingRequest & { quotations: Quotation[]; seller_risk_assessments: SellerRiskAssessment | null })[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Personal Shopping"
        title="My requests"
        description="Send us anything from a Japanese store and we'll price it out before buying."
      />

      <div className="mb-6">
        <Link
          href="/customer/shopping-requests/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          + New request
        </Link>
      </div>

      {!requests || requests.length === 0 ? (
        <EmptyState
          title="No requests yet"
          body="Found something in a Japanese store you can't buy yourself? Send us the link and we'll take it from there."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <RequestCard key={r.id} request={r} />
          ))}
        </div>
      )}
    </div>
  );
}
