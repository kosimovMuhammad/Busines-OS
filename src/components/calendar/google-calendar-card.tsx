"use client";

import { useTranslations } from "next-intl";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useConnectGoogleCalendarMutation,
  useDisconnectGoogleCalendarMutation,
  useGetCalendarStatusQuery,
} from "@/lib/api/calendar.api";

export function GoogleCalendarCard() {
  const t = useTranslations("pages.calendar.connect");
  const { data: status } = useGetCalendarStatusQuery();
  const [connect, { isLoading: isConnecting }] = useConnectGoogleCalendarMutation();
  const [disconnect, { isLoading: isDisconnecting }] = useDisconnectGoogleCalendarMutation();

  const connected = status?.connected ?? false;

  const handleConnect = async () => {
    try {
      const { url } = await connect().unwrap();
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnect().unwrap();
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-md border px-3 py-1.5 ${
        connected ? "border-border-subtle bg-surface" : "border-warning/30 bg-warning-bg"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2 text-[12px]">
        <CalendarDays className={`size-3.5 shrink-0 ${connected ? "text-success" : "text-warning"}`} />
        <span className="font-medium text-text-primary">{t("title")}</span>
        <span className="truncate text-text-secondary">· {connected ? t("connected") : t("notConnected")}</span>
      </div>
      {connected ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleDisconnect}
          disabled={isDisconnecting}
        >
          {t("disconnect")}
        </Button>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={handleConnect} disabled={isConnecting}>
          {t("connect")}
        </Button>
      )}
    </div>
  );
}
