// next-intl uses "tj"; Intl knows Tajik as "tg".
export function intlLocale(locale: string): string {
  return locale === "tj" ? "tg" : locale;
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function dayDiff(a: Date, b: Date): number {
  return Math.round((startOfDay(a) - startOfDay(b)) / 86_400_000);
}

export function formatClock(iso: string | null | undefined, locale: string): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso)
  );
}

/** Conversation-list timestamp: clock today, "yesterday", weekday this week, else short date. */
export function formatListTime(
  iso: string | null | undefined,
  locale: string,
  yesterday: string
): string {
  if (!iso) return "";
  const d = new Date(iso);
  const diff = dayDiff(new Date(), d);
  const loc = intlLocale(locale);
  if (diff <= 0) return formatClock(iso, locale);
  if (diff === 1) return yesterday;
  if (diff < 7) return new Intl.DateTimeFormat(loc, { weekday: "short" }).format(d);
  return new Intl.DateTimeFormat(loc, { day: "2-digit", month: "2-digit", year: "2-digit" }).format(d);
}

export function formatDateSeparator(
  iso: string,
  locale: string,
  labels: { today: string; yesterday: string }
): string {
  const d = new Date(iso);
  const diff = dayDiff(new Date(), d);
  if (diff === 0) return labels.today;
  if (diff === 1) return labels.yesterday;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(d);
}

export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const v = bytes / 1024 ** i;
  return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

export function formatDuration(sec: number | null | undefined): string {
  const s = Math.max(0, Math.round(sec ?? 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Decode the base64 waveform (bytes 0-255) the backend sends, resampled to `bars` values 0..1. */
export function decodeWaveform(b64: string | null | undefined, bars = 36): number[] {
  let raw: number[] = [];
  if (b64) {
    try {
      raw = Array.from(atob(b64), (c) => c.charCodeAt(0) / 255);
    } catch {
      raw = [];
    }
  }
  if (!raw.length) return Array.from({ length: bars }, (_, i) => 0.3 + 0.4 * Math.abs(Math.sin(i * 1.7)));
  return Array.from({ length: bars }, (_, i) => {
    const from = Math.floor((i * raw.length) / bars);
    const to = Math.max(from + 1, Math.floor(((i + 1) * raw.length) / bars));
    const slice = raw.slice(from, to);
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}

export type AgoLabels = { now: string; min: string; hour: string; day: string; week: string };

/** Instagram-style short age: "now", "5 min", "23 h", "6 d", "13 w". */
export function formatShortAgo(iso: string | null | undefined, labels: AgoLabels, now = Date.now()): string {
  if (!iso) return "";
  const sec = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (sec < 60) return labels.now;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} ${labels.min}`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} ${labels.hour}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${labels.day}`;
  return `${Math.floor(days / 7)} ${labels.week}`;
}

/** Instagram-style separator between message groups: "Today 6:32 PM" / "Nov 5, 6:32 PM". */
export function formatGroupTime(
  iso: string,
  locale: string,
  labels: { today: string; yesterday: string }
): string {
  const d = new Date(iso);
  const diff = dayDiff(new Date(), d);
  const clock = formatClock(iso, locale);
  if (diff === 0) return `${labels.today} ${clock}`;
  if (diff === 1) return `${labels.yesterday} ${clock}`;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const date = new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(d);
  return `${date}, ${clock}`;
}
