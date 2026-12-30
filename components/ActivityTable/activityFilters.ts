import type { TFunction } from "i18next";
import {
  AppWindow,
  CalendarDays,
  Clock,
  Cpu,
  Globe,
  Monitor,
  Play,
  User,
  type LucideIcon,
} from "lucide-react";

import { formatDateTime } from "@/lib/dateFormat";
import type FilterItem from "../DataTableFilters/FilterItem";
import type { DatesRangeValue, NumberRangeValue } from "../DataTableFilters/FilterItem";

export type FilterValue = FilterItem["value"];

export type FilterField = {
  key: string;
  label: string;
  Icon: LucideIcon;
  kind: "text" | "stream" | "date" | "number";
};

/** The desktop table's column filters, except the title, which has its own search box on phones. */
export const getFilterFields = (t: TFunction): FilterField[] => [
  { key: "userName", label: t("common.user", "User"), Icon: User, kind: "text" },
  { key: "dateCreated", label: t("common.date_created", "Date Created"), Icon: CalendarDays, kind: "date" },
  { key: "directPlay", label: t("activity.stream", "Stream"), Icon: Cpu, kind: "stream" },
  { key: "client", label: t("common.client", "Client"), Icon: AppWindow, kind: "text" },
  { key: "device", label: t("common.device", "Device"), Icon: Monitor, kind: "text" },
  { key: "playCount", label: t("common.unit.plays", "Plays"), Icon: Play, kind: "number" },
  { key: "playDuration", label: t("activity.total_playback", "Total Playback"), Icon: Clock, kind: "number" },
  { key: "ipAddress", label: t("common.ip_address", "IP Address"), Icon: Globe, kind: "text" },
];

/** The desktop filter can also hold one exact number, which is a range with equal ends. */
export function toNumberRange(value: FilterValue | undefined): NumberRangeValue {
  if (typeof value === "number") {
    return { min: value, max: value };
  }
  return (value as NumberRangeValue | null | undefined) ?? { min: null, max: null };
}

export function isFilterSet(value: FilterValue | undefined): boolean {
  if (value == null) {
    return false;
  }
  if (typeof value === "string") {
    return value.trim() !== "";
  }
  if (Array.isArray(value)) {
    return value.every((d) => d != null);
  }
  if (typeof value === "object" && "min" in value) {
    return value.min != null || value.max != null;
  }
  return true;
}

function formatRange(from: string | null, to: string | null): string {
  if (from != null && to != null) {
    return from === to ? from : `${from} – ${to}`;
  }
  return from != null ? `≥ ${from}` : `≤ ${to}`;
}

/** Short text for a filter that is set, e.g. "alex", "≥ 5" or "1 Dec – 24 Dec". */
export function formatFilterValue(field: FilterField, value: FilterValue, t: TFunction): string {
  switch (field.kind) {
    case "stream":
      return value ? t("common.direct", "Direct") : t("common.transcode", "Transcode");
    case "date": {
      const day = (d: Date | null) =>
        d &&
        formatDateTime(d, {
          day: "numeric",
          month: "short",
          year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
        });
      const [from, to] = value as DatesRangeValue;
      return formatRange(day(from), day(to));
    }
    case "number": {
      const { min, max } = toNumberRange(value);
      return formatRange(min?.toString() ?? null, max?.toString() ?? null);
    }
    default:
      return String(value);
  }
}
