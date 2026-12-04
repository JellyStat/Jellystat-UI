import i18n from "./i18n";

/** "auto" follows the display language's convention; "12" / "24" force a clock style. */
export type HourFormat = "auto" | "12" | "24";

export const HOUR_FORMAT_STORAGE_KEY = "PREF_HOUR_FORMAT";

export function getHourFormat(): HourFormat {
  if (typeof window === "undefined") return "auto";
  try {
    const stored = window.localStorage.getItem(HOUR_FORMAT_STORAGE_KEY);
    return stored === "12" || stored === "24" ? stored : "auto";
  } catch {
    return "auto";
  }
}

export function setHourFormat(format: HourFormat) {
  if (typeof window === "undefined") return;
  try {
    if (format === "auto") window.localStorage.removeItem(HOUR_FORMAT_STORAGE_KEY);
    else window.localStorage.setItem(HOUR_FORMAT_STORAGE_KEY, format);
  } catch {
    /* ignore storage errors */
  }
}

// hourCycle rather than hour12: some browsers render midnight as "24:00" with hour12=false
function hourCycleOption(): Pick<Intl.DateTimeFormatOptions, "hourCycle"> {
  const format = getHourFormat();
  if (format === "12") return { hourCycle: "h12" };
  if (format === "24") return { hourCycle: "h23" };
  return {};
}

function locale(): string | undefined {
  return i18n.language || undefined;
}

function toDate(value: string | number | Date | null | undefined): Date | null {
  if (value == null || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * ISO 8601 in local time with the UTC offset, e.g. 2026-12-04T00:00:00.000+02:00. Use this for dates sent to the
 * API: it is the same moment as toISOString(), but tells the API which calendar the caller is on.
 */
export function toOffsetISOString(d: Date): string {
  const pad = (n: number, width = 2) => String(Math.abs(n)).padStart(width, "0");
  const offset = -d.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}` +
    `${sign}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`
  );
}

const DEFAULT_DATE_TIME: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
};

/** Numeric date in the display language's order, e.g. 19/11/2026 (en-GB) or 11/19/2026 (en-US). */
export const SHORT_DATE: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit" };

/** Date and time, honouring the user's 12/24-hour preference. Returns "" for empty or invalid input. */
export function formatDateTime(
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = DEFAULT_DATE_TIME,
): string {
  const d = toDate(value);
  return d ? d.toLocaleString(locale(), { ...options, ...hourCycleOption() }) : "";
}

/** Time of day (hours and minutes), honouring the user's 12/24-hour preference. */
export function formatTime(value: string | number | Date | null | undefined): string {
  const d = toDate(value);
  return d ? d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", ...hourCycleOption() }) : "";
}

/** Label for an hour of the day (0-23), e.g. "13:00" or "01:00 PM". */
export function formatHourOfDay(hour: number): string {
  return formatTime(new Date(2000, 0, 1, hour, 0, 0));
}

const DAY = 86400;
const HOUR = 3600;
const MINUTE = 60;

/** How long ago something happened, e.g. "2h ago". Returns "" for empty or invalid input. */
export function formatTimeAgo(value: string | number | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  const rtf = new Intl.RelativeTimeFormat(locale(), { style: "narrow" });
  if (seconds >= DAY) return rtf.format(-Math.floor(seconds / DAY), "day");
  if (seconds >= HOUR) return rtf.format(-Math.floor(seconds / HOUR), "hour");
  if (seconds >= MINUTE) return rtf.format(-Math.floor(seconds / MINUTE), "minute");
  return rtf.format(-seconds, "second");
}

/** Duration in its two largest units, e.g. "36d 21h", "4h 12m" or "45s". Returns "" when there is none. */
export function formatShortDuration(seconds: number | null | undefined): string {
  if (!seconds) return "";
  const parts: [number, string][] = [
    [Math.floor(seconds / DAY), "day"],
    [Math.floor((seconds % DAY) / HOUR), "hour"],
    [Math.floor((seconds % HOUR) / MINUTE), "minute"],
    [Math.floor(seconds % MINUTE), "second"],
  ];
  const first = parts.findIndex(([value]) => value > 0);
  if (first === -1) return "";
  return parts
    .slice(first, first + 2)
    .filter(([value]) => value > 0)
    .map(([value, unit]) => new Intl.NumberFormat(locale(), { style: "unit", unit, unitDisplay: "narrow" }).format(value))
    .join(" ");
}
