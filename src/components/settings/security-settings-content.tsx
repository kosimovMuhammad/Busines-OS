"use client";

import { useTranslations } from "next-intl";
import { SettingsRow } from "./settings-row";
import { SessionsTab } from "./sessions-tab";
import { LoginHistoryTab } from "./login-history-tab";

/** Design I43, "Sign-in and security": the open sessions, then the sign-in history. */
export function SecuritySettingsContent() {
  const t = useTranslations("pages.settingsSecurity.page");
  return (
    <div className="max-w-5xl">
      <SettingsRow title={t("sessions")} hint={t("sessionsHint")}>
        <SessionsTab />
      </SettingsRow>
      <SettingsRow title={t("history")} hint={t("historyHint")}>
        <LoginHistoryTab />
      </SettingsRow>
    </div>
  );
}
