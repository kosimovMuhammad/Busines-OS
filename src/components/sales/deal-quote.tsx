"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useGetDealQuery } from "@/lib/api/deals.api";
import { useGetContactQuery } from "@/lib/api/contacts.api";
import { useGetDealProductsQuery } from "@/lib/api/dealProducts.api";
import { SalesDocument } from "./sales-document";

/** Commercial proposal (КП) built from the goods on a deal. */
export function DealQuote({ dealId }: { dealId: string }) {
  const { data: deal } = useGetDealQuery(dealId);
  const { data: products } = useGetDealProductsQuery(dealId);
  const { data: contact } = useGetContactQuery(deal?.contactId ?? "", { skip: !deal?.contactId });

  if (!deal || !products) return <Skeleton className="mx-auto h-[70vh] w-full max-w-[210mm]" />;

  return (
    <SalesDocument
      kind="quote"
      date={new Date().toISOString()}
      title={deal.title}
      client={contact ?? null}
      rows={products.rows}
      totals={products.totals}
      currency={products.currency || deal.currency}
      backHref={`/deals/${deal.id}?tab=products`}
    />
  );
}
