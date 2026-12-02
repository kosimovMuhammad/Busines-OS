import { getTranslations } from "next-intl/server";
import { CalendarContent } from "@/components/calendar/calendar-content";

export default async function CalendarPage() {
  const t = await getTranslations("pages.calendar");

  return (
    <>
      {/* design D19: the week range is the visible title; the page name stays for screen readers */}
      <h1 className="sr-only">{t("title")}</h1>
      <CalendarContent />
    </>
  );
}
