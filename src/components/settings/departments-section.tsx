"use client";

import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RequireRole } from "@/components/shared/require-role";
import { useRole } from "@/lib/hooks/useRole";
import { DepartmentsTab } from "./departments-tab";
import { TeamsTab } from "./teams-tab";
import { OrgChartTab } from "./org-chart-tab";

export function DepartmentsSection() {
  const t = useTranslations("pages.settingsOrganization.tabs");
  const { hasRole } = useRole();
  const canManage = hasRole(["Owner", "Admin"]);

  return (
    <RequireRole roles={["Owner", "Admin", "Manager"]}>
      <Tabs defaultValue="departments">
        <TabsList>
          <TabsTrigger value="departments">{t("departments")}</TabsTrigger>
          <TabsTrigger value="teams">{t("teams")}</TabsTrigger>
          <TabsTrigger value="orgChart">{t("orgChart")}</TabsTrigger>
        </TabsList>
        <TabsContent value="departments" className="mt-4">
          <DepartmentsTab canManage={canManage} />
        </TabsContent>
        <TabsContent value="teams" className="mt-4">
          <TeamsTab canManage={canManage} />
        </TabsContent>
        <TabsContent value="orgChart" className="mt-4">
          <OrgChartTab />
        </TabsContent>
      </Tabs>
    </RequireRole>
  );
}
