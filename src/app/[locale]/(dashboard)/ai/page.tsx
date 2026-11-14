import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { AiContent } from "@/components/ai/ai-content";
import { RouteGuard } from "@/components/guards/route-guard";
import { Skeleton } from "@/components/ui/skeleton";

export default async function AiPage() {
  const t = await getTranslations("pages.ai");

  return (
    <RouteGuard module="aiAssistant">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {/* AiContent reads ?tool= via useSearchParams. */}
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <AiContent />
      </Suspense>
    </RouteGuard>
  );
}
