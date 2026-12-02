"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useAppSelector } from "@/store/hooks";

const ALL = "__all__";

/** Design D19a: "My calendar" (or everyone's, or a colleague's) and "+ Meeting" in the calendar toolbar. */
export function CalendarFilters({
  organizerId,
  onOrganizerIdChange,
  onCreate,
}: {
  organizerId: string;
  onOrganizerIdChange: (value: string) => void;
  onCreate: () => void;
}) {
  const t = useTranslations("pages.calendar");
  const { data: users } = useGetUsersQuery();
  const me = useAppSelector((s) => s.auth.user?.id);
  const nameOf = (value: string) =>
    !value || value === ALL ? t("allCalendars") : value === me ? t("myCalendar") : (users?.find((u) => u.id === value)?.name ?? t("allCalendars"));

  return (
    <>
      <Select value={organizerId || ALL} onValueChange={(value) => onOrganizerIdChange(value === ALL || !value ? "" : value)}>
        <SelectTrigger className="h-8 w-44" aria-label={t("allOrganizers")}>
          <SelectValue>{(value: string) => nameOf(value)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("allCalendars")}</SelectItem>
          {me && <SelectItem value={me}>{t("myCalendar")}</SelectItem>}
          {users
            ?.filter((u) => u.id !== me)
            .map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.name}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>

      <PermissionGuard module="calendar" action="create">
        <Button type="button" onClick={onCreate}>
          <Plus className="size-3.5" />
          {t("meeting")}
        </Button>
      </PermissionGuard>
    </>
  );
}
