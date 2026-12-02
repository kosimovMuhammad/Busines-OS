"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Check, Loader2, MapPin, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useGetDealsQuery } from "@/lib/api/deals.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import {
  useCreateMeetingMutation,
  useUpdateMeetingMutation,
  useUpdateMeetingStatusMutation,
} from "@/lib/api/calendar.api";
import { createMeetingSchema, type MeetingFormValues } from "@/lib/schemas/meeting.schema";
import { cn } from "@/lib/utils";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import type { Meeting } from "@/types/api";
import type { MeetingStatus } from "@/types/enums";

const NONE = "__none__";
const STATUSES: MeetingStatus[] = ["Scheduled", "Completed", "Cancelled"];

const inputClass =
  "h-8 w-full rounded-md border border-border-strong bg-surface px-2.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";

function toLocalInputValue(iso: string) {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export function MeetingFormSheet({
  open,
  onOpenChange,
  meeting,
  defaultStartAt,
  defaultContactId,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meeting: Meeting | null;
  defaultStartAt?: Date;
  defaultContactId?: string;
  onDelete?: () => void;
}) {
  const t = useTranslations("pages.calendar.form");
  const tStatus = useTranslations("enums.meetingStatus");
  const tValidation = useTranslations("validation");
  const isEdit = !!meeting;

  const { data: contactsPage } = useGetContactsQuery({ limit: 200 });
  const { data: deals } = useGetDealsQuery();
  const { data: users } = useGetUsersQuery();
  const [createMeeting, { isLoading: isCreating }] = useCreateMeetingMutation();
  const [updateMeeting, { isLoading: isUpdating }] = useUpdateMeetingMutation();
  const [updateStatus, { isLoading: isUpdatingStatus }] = useUpdateMeetingStatusMutation();
  const isSubmitting = isCreating || isUpdating || isUpdatingStatus;
  const canMutate = useCanMutate("calendar", isEdit ? "update" : "create");
  const canDelete = useCanMutate("calendar", "delete");

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<MeetingFormValues>({
    resolver: zodResolver(
      createMeetingSchema({
        required: tValidation("required"),
        endAfterStart: t("endAfterStart"),
      })
    ),
    defaultValues: { title: "", startAt: "", endAt: "" },
  });

  useEffect(() => {
    if (!open) return;
    const start = meeting ? new Date(meeting.startAt) : (defaultStartAt ?? new Date());
    const end = meeting ? new Date(meeting.endAt) : new Date(start.getTime() + 60 * 60000);
    reset({
      title: meeting?.title ?? "",
      contactId: meeting?.contactId ?? defaultContactId ?? "",
      dealId: meeting?.dealId ?? "",
      startAt: toLocalInputValue(start.toISOString()),
      endAt: toLocalInputValue(end.toISOString()),
      location: meeting?.location ?? "",
      description: meeting?.description ?? "",
      attendeeUserIds: meeting?.attendeeUserIds ?? [],
    });
  }, [open, meeting, defaultStartAt, defaultContactId, reset]);

  const contactId = watch("contactId");
  const dealId = watch("dealId");
  const attendeeUserIds = watch("attendeeUserIds") ?? [];

  const toggleAttendee = (userId: string) => {
    const current = attendeeUserIds;
    setValue(
      "attendeeUserIds",
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId]
    );
  };

  const onSubmit = async (values: MeetingFormValues) => {
    const body = {
      title: values.title,
      contactId: values.contactId || undefined,
      dealId: values.dealId || undefined,
      startAt: new Date(values.startAt).toISOString(),
      endAt: new Date(values.endAt).toISOString(),
      location: values.location || undefined,
      description: values.description || undefined,
      attendeeUserIds: values.attendeeUserIds,
    };

    try {
      if (isEdit && meeting) {
        await updateMeeting({ id: meeting.id, body }).unwrap();
      } else {
        await createMeeting(body).unwrap();
      }
      onOpenChange(false);
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const handleStatusChange = async (status: MeetingStatus) => {
    if (!meeting || status === meeting.status) return;
    try {
      await updateStatus({ id: meeting.id, body: { status } }).unwrap();
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const startAt = watch("startAt") ?? "";
  const endAt = watch("endAt") ?? "";
  const day = startAt.slice(0, 10);
  const setPart = (field: "date" | "start" | "end", value: string) => {
    const d = field === "date" ? value : day;
    const st = field === "start" ? value : startAt.slice(11, 16);
    const en = field === "end" ? value : endAt.slice(11, 16);
    setValue("startAt", `${d}T${st}`, { shouldValidate: !!errors.endAt });
    setValue("endAt", `${d}T${en}`, { shouldValidate: !!errors.endAt });
  };
  const label = "text-[12px] font-medium text-text-secondary";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* design D19c: a compact modal in the middle of the calendar */}
      <SheetContent side="center" className="gap-0 p-0 sm:max-w-[520px]">
        <SheetHeader className="px-5 pt-4 pb-2">
          <SheetTitle className="text-[15px] font-semibold">{isEdit ? t("editTitle") : t("createTitle")}</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pb-4">
          <div className="space-y-1">
            <label htmlFor="meeting-title" className={label}>{t("title")}</label>
            <input id="meeting-title" className={inputClass} {...register("title")} />
            {errors.title && <p className="text-xs text-danger">{errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-2.5">
            <div className="space-y-1">
              <label htmlFor="meeting-date" className={label}>{t("date")}</label>
              <input id="meeting-date" type="date" className={inputClass} value={day} onChange={(e) => e.target.value && setPart("date", e.target.value)} />
            </div>
            <div className="space-y-1">
              <label htmlFor="meeting-startAt" className={label}>{t("startAt")}</label>
              <input id="meeting-startAt" type="time" step={300} className={inputClass} value={startAt.slice(11, 16)} onChange={(e) => e.target.value && setPart("start", e.target.value)} />
            </div>
            <div className="space-y-1">
              <label htmlFor="meeting-endAt" className={label}>{t("end")}</label>
              <input id="meeting-endAt" type="time" step={300} className={inputClass} value={endAt.slice(11, 16)} onChange={(e) => e.target.value && setPart("end", e.target.value)} />
            </div>
          </div>
          {errors.endAt && <p className="-mt-2 text-xs text-danger">{errors.endAt.message}</p>}

          {isEdit && meeting && (
            <div className="space-y-1">
              <span className={label}>{t("status")}</span>
              <div className="flex rounded-md bg-fill p-0.5" role="radiogroup" aria-label={t("status")}>
                {STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    role="radio"
                    aria-checked={meeting.status === st}
                    onClick={() => handleStatusChange(st)}
                    className={cn(
                      "h-7 flex-1 rounded-[5px] text-[13px] transition-colors",
                      meeting.status === st ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
                    )}
                  >
                    {tStatus(st)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <span className={label}>{t("attendees")}</span>
            <div className="flex flex-wrap gap-1.5">
              {users?.map((u) => {
                const on = attendeeUserIds.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleAttendee(u.id)}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors",
                      on ? "border-acc-300 bg-selected text-selected-ink" : "border-border-subtle text-text-secondary hover:bg-fill"
                    )}
                  >
                    {on && <Check className="size-3" />}
                    {u.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="meeting-location" className={label}>{t("location")}</label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-text-tertiary" />
              <input id="meeting-location" className={cn(inputClass, "pl-8")} placeholder={t("locationHint")} {...register("location")} />
            </div>
          </div>

          <div className="space-y-1">
            <span className={label}>{t("related")}</span>
            <div className="grid grid-cols-2 gap-2.5">
              <Select value={contactId || NONE} onValueChange={(value) => setValue("contactId", value === NONE || !value ? "" : value)}>
                <SelectTrigger id="meeting-contact" aria-label={t("relatedContact")} className="h-8 w-full">
                  <SelectValue>
                    {(value: string) => {
                      const c = contactsPage?.data.find((x) => x.id === value);
                      return c ? [c.firstName, c.lastName].filter(Boolean).join(" ") : t("noContact");
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("noContact")}</SelectItem>
                  {contactsPage?.data.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {[c.firstName, c.lastName].filter(Boolean).join(" ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={dealId || NONE} onValueChange={(value) => setValue("dealId", value === NONE || !value ? "" : value)}>
                <SelectTrigger id="meeting-deal" aria-label={t("relatedDeal")} className="h-8 w-full">
                  <SelectValue>{(value: string) => deals?.find((x) => x.id === value)?.title ?? t("noDeal")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("noDeal")}</SelectItem>
                  {deals?.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="meeting-description" className={label}>{t("description")}</label>
            <textarea id="meeting-description" rows={2} className={cn(inputClass, "h-auto min-h-14 resize-none py-1.5")} {...register("description")} />
          </div>
        </form>

        <SheetFooter className="mt-0 flex-row items-center gap-2 border-t border-border-subtle bg-fill/40 px-5 py-3">
          {isEdit && onDelete && canDelete && (
            <Button type="button" variant="ghost" className="text-danger" onClick={onDelete} disabled={!canMutate}>
              <Trash2 className="size-4" />
              {t("delete")}
            </Button>
          )}
          <Button type="button" variant="ghost" className="ml-auto" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={handleSubmit(onSubmit)} disabled={isSubmitting || !canMutate}>
            {isSubmitting && <Loader2 className="size-4 animate-spin" />}
            {isEdit ? t("save") : t("create")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
