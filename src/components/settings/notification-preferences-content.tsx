"use client";

import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useGetNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
} from "@/lib/api/notificationPreferences.api";
import type { NotificationChannel, NotificationType } from "@/types/enums";

const GROUPS: { key: string; types: NotificationType[] }[] = [
  { key: "deals", types: ["DealAssigned", "DealStageChanged", "LeadAssigned"] },
  { key: "tasks", types: ["TaskAssigned", "TaskDue", "TaskOverdue"] },
  { key: "messages", types: ["NewMessage", "MissedCall", "IncomingCall"] },
  { key: "finance", types: ["PaymentReceived"] },
  { key: "team", types: ["MentionInComment", "InviteAccepted", "RoleChanged"] },
];

const CHANNELS: NotificationChannel[] = ["InApp", "Email", "WhatsApp"];
const GRID = "grid grid-cols-[minmax(0,1fr)_repeat(3,5.5rem)] items-center sm:grid-cols-[minmax(0,1fr)_repeat(3,7rem)]";

export function NotificationPreferencesContent() {
  const t = useTranslations("pages.settingsNotifications");
  const tType = useTranslations("enums.notificationType");
  const tChannel = useTranslations("enums.notificationChannel");

  const { data: preferences, isLoading } = useGetNotificationPreferencesQuery();
  const [updatePreferences] = useUpdateNotificationPreferencesMutation();

  if (isLoading || !preferences) {
    return <Skeleton className="h-96 w-full" />;
  }

  const toggle = (type: NotificationType, channel: NotificationChannel, enabled: boolean) => {
    const next = preferences.map((p) =>
      p.type === type && p.channel === channel ? { ...p, enabled } : p
    );
    updatePreferences({ preferences: next });
  };

  const known = new Set(preferences.map((p) => p.type));

  return (
    <div className="max-w-4xl overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <div className={`${GRID} border-b border-border-subtle px-4 py-3 text-xs text-text-tertiary`}>
        <span>{t("columnType")}</span>
        {CHANNELS.map((c) => (
          <span key={c} className="text-center">
            {tChannel(c)}
          </span>
        ))}
      </div>

      {GROUPS.map((group) => {
        const types = group.types.filter((type) => known.has(type));
        if (types.length === 0) return null;
        return (
          <div key={group.key}>
            <p className="border-b border-border-subtle bg-surface-elevated/40 px-4 py-2 text-xs text-text-tertiary">
              {t(`groups.${group.key}`)}
            </p>
            {types.map((type) => (
              <div
                key={type}
                className={`${GRID} border-b border-border-subtle px-4 py-3 last:border-b-0`}
              >
                <span className="text-sm font-medium text-text-primary">{tType(type)}</span>
                {CHANNELS.map((channel) => {
                  const item = preferences.find((p) => p.type === type && p.channel === channel);
                  return (
                    <span key={channel} className="flex justify-center">
                      <Switch
                        checked={item?.enabled ?? false}
                        disabled={!item}
                        aria-label={`${tType(type)} — ${tChannel(channel)}`}
                        onCheckedChange={(checked) => toggle(type, channel, checked === true)}
                      />
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
