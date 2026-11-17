import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { AiUsagePanel } from "@/components/settings/ai-usage-content";
import { UsageBars } from "@/components/settings/usage-bars";
import { RouteGuard } from "@/components/guards/route-guard";
import { AiOnly } from "@/components/ai/ai-only";

export default function SettingsAiUsagePage() {
  return (
    <SettingsPageShell itemKey="usage">
      <RouteGuard module="settingsAiUsage">
        <div className="max-w-4xl space-y-6">
          <UsageBars />
          {/* AI statistics only on a plan with AI (Pro and up). */}
          <AiOnly>
            <AiUsagePanel />
          </AiOnly>
        </div>
      </RouteGuard>
    </SettingsPageShell>
  );
}
