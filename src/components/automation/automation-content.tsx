"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RequireRole } from "@/components/shared/require-role";
import { WebhooksTab } from "./webhooks-tab";
import { WebhookLogsTab } from "./webhook-logs-tab";

// Outgoing webhooks and their delivery log (/automation/webhooks); automations live on /automation.
function WebhooksInner() {
  const t = useTranslations("pages.automation.tabs");
  const tw = useTranslations("pages.automation.webhooksPage");

  return (
    <div className="space-y-4">
      <Link href="/automation" className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary">
        <ArrowLeft className="size-4" />
        {tw("back")}
      </Link>
      <Tabs defaultValue="webhooks">
        <TabsList variant="line" className="w-full justify-start gap-4 border-b border-border-subtle">
          <TabsTrigger value="webhooks">{t("webhooks")}</TabsTrigger>
          <TabsTrigger value="logs">{t("logs")}</TabsTrigger>
        </TabsList>
        <TabsContent value="webhooks" className="mt-4">
          <WebhooksTab />
        </TabsContent>
        <TabsContent value="logs" className="mt-4">
          <WebhookLogsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function AutomationContent() {
  return (
    <RequireRole roles={["Owner", "Admin"]}>
      <WebhooksInner />
    </RequireRole>
  );
}
