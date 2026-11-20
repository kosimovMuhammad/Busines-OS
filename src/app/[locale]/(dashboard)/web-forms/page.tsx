import { RouteGuard } from "@/components/guards/route-guard";
import { WebFormsContent } from "@/components/web-forms/web-forms-content";

export default function WebFormsPage() {
  return (
    <RouteGuard module="webForms">
      <WebFormsContent />
    </RouteGuard>
  );
}
