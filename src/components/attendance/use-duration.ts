import { useTranslations } from "next-intl";

/** 25 -> "25 min", 500 -> "8 h 20 min", 120 -> "2 h" in the user's language. */
export function useDuration() {
  const t = useTranslations("attendance.duration");
  return (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return t("m", { m });
    return m === 0 ? t("h", { h }) : t("hm", { h, m });
  };
}
