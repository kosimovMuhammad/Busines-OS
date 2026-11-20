import { RouteGuard } from "@/components/guards/route-guard";
import { CompaniesContent } from "@/components/companies/companies-content";

export default function CompaniesPage() {
  return (
    <RouteGuard module="contacts">
      <CompaniesContent />
    </RouteGuard>
  );
}
