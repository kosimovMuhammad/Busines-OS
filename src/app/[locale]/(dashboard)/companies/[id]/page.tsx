import { RouteGuard } from "@/components/guards/route-guard";
import { CompanyDetailContent } from "@/components/companies/company-detail-content";

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteGuard module="contacts">
      <CompanyDetailContent id={id} />
    </RouteGuard>
  );
}
