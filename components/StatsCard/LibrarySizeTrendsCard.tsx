import { GridifyQueryBuilder, ConditionalOperator as op } from "gridify-client";
import { HardDrive, Layers, Calendar, CalendarDays, CalendarRange, ChevronDown } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { DateRange } from "react-day-picker";
import { useTranslation } from "react-i18next";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  DefaultZIndexes,
} from "recharts";
import NoData from "@/components/ErrorCards/NoData";
import {
  chartColors as themeChartColors,
  chartSeries as seriesColors,
  cn,
  DateRangePicker,
  focusRing,
  Select,
  Spinner,
} from "@/components/ui";
import {
  HeadlessPopover as Popover,
  HeadlessPopoverPanel as PopoverPanel,
  PopoverButton,
} from "@/components/ui/headless";
import client from "@/lib/api";
import { formatDateTime, SHORT_DATE } from "@/lib/dateFormat";
import { ChartStats } from "@/lib/models/chartStats";
import TrendInterval from "@/lib/models/enums/trendInterval";
import { readSizeTrendsPreferences, storeSizeTrendsPreferences } from "@/lib/statsPreferences";
import ErrorCard from "../ErrorCards/ErrorCard";

type SizeMetric = "size" | "count";

// Keys are "yyyy-MM-dd" (Day, and Week = the week's Monday) or "yyyy-MM" (Month). Read them as local dates:
// new Date("yyyy-MM-dd") is UTC midnight, which shows as the previous day west of UTC.
function parseKey(key: string): Date | null {
  const [y, m, d] = String(key).split("-").map(Number);
  if (!y || !m) return null;
  return new Date(y, m - 1, d || 1);
}

// The picked day as yyyy-MM-dd in local time, for the snapshots' Date filter
function toDateParam(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Shorter than formatBytes, for the Y axis
function formatAxisBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0";
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), sizes.length - 1);
  return `${Number((bytes / Math.pow(1024, i)).toFixed(1))} ${sizes[i]}`;
}

const getDefaultStartDate = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 90);
  return start;
};

const getDefaultEndDate = () => {
  const now = new Date();
  now.setHours(23, 59, 59, 999);
  return now;
};

type Props = {
  /** Show only this library */
  libraryId?: string;
};

export default function LibrarySizeTrendsCard({ libraryId }: Props) {
  const { t } = useTranslation("common");

  const [stats, setStats] = useState<ChartStats[]>([]);
  const [stored] = useState(readSizeTrendsPreferences);
  const [metric, setMetric] = useState<SizeMetric>(stored.metric === "count" ? "count" : "size");
  const [interval, setTrendInterval] = useState<TrendInterval>(
    Object.values(TrendInterval).find((i) => i === stored.interval) ?? TrendInterval.Day
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Libraries the user has toggled off via the legend
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(
    () => new Set(Array.isArray(stored.hiddenSeries) ? stored.hiddenSeries : [])
  );

  const toggleSeries = (name: string) => {
    const next = new Set(hiddenSeries);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setHiddenSeries(next);
    storeSizeTrendsPreferences({ hiddenSeries: [...next] });
  };

  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    const from = new Date(stored.from ?? "");
    const to = new Date(stored.to ?? "");
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return { from: getDefaultStartDate(), to: getDefaultEndDate() };
    }
    return { from, to };
  });

  // Bumped per request so a slow, older response can't overwrite a newer one
  const requestId = useRef(0);

  const fetchData = useCallback(async () => {
    if (!dateRange?.from || !dateRange?.to) return;
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const query = new GridifyQueryBuilder();
      query.startGroup();
      query.addCondition("Date", op.GreaterThanOrEqual, toDateParam(dateRange.from));
      query.and();
      query.addCondition("Date", op.LessThanOrEqual, toDateParam(dateRange.to));
      query.endGroup();
      if (libraryId) {
        query.and();
        query.addCondition("LibraryId", op.Equal, libraryId);
      }
      const data = await client.Stats.getLibrarySizeTrends(query.build(), { interval });
      if (id !== requestId.current) return;
      setStats(data);
    } catch (err: any) {
      if (err?.name === "AbortError" || id !== requestId.current) return;
      console.error(err);
      setError(err?.message ?? String(err));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [dateRange, interval, libraryId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- DATA TRANSFORMATION ---
  // A library missing from a point (not synced yet, or archived since) stays undefined so its line has a gap
  // instead of dropping to zero.
  const legends = Array.from(new Set(stats.flatMap((r) => r.stats.map((s) => s.legend))));
  const chartData = stats.map((r) => {
    const row: Record<string, any> = { key: r.key };
    for (const s of r.stats) row[s.legend] = (row[s.legend] ?? 0) + ((metric === "size" ? s.size : s.count) ?? 0);
    return row;
  });

  // Draw the largest libraries at the back so they don't cover the smaller ones. An explicit zIndex
  // is needed because recharts otherwise moves a re-shown area to the front.
  const total = (l: string) => chartData.reduce((sum, row) => sum + (row[l] ?? 0), 0);
  const backToFront = [...legends].sort((a, b) => total(b) - total(a));
  const chartSeries = legends.map((l, i) => ({
    name: l,
    dataKey: l,
    // index-based: library names can contain spaces, which makes url(#...) invalid and the fill solid black
    gradientId: `size-trends-gradient-${i}`,
    color: seriesColors[i % seriesColors.length],
    zIndex: DefaultZIndexes.area + backToFront.indexOf(l),
  }));

  // --- FORMATTERS ---
  const formatValue = (val: number) =>
    metric === "size" ? (val.formatBytes() ?? "0") : val.toLocaleString(undefined, { maximumFractionDigits: 0 });

  const formatTick = (key: string) => {
    const d = parseKey(key);
    if (!d) return key;
    return interval === TrendInterval.Month
      ? formatDateTime(d, { month: "short", year: "numeric" })
      : formatDateTime(d, { month: "short", day: "numeric" });
  };

  const formatLabel = (key: string) => {
    const d = parseKey(key);
    if (!d) return key;
    if (interval === TrendInterval.Month) return formatDateTime(d, { month: "long", year: "numeric" });
    if (interval === TrendInterval.Week) {
      return t("statistics.week_of", "Week of {{date}}", {
        date: formatDateTime(d, { month: "short", day: "numeric" }),
      });
    }
    return formatDateTime(d, { weekday: "short", month: "short", day: "numeric" });
  };

  // Only commit complete ranges so a half-picked range doesn't trigger a fetch.
  // Clearing the selection falls back to the default 90-day window.
  const handleDateRange = (range: DateRange | undefined) => {
    if (!range?.from) {
      setDateRange({ from: getDefaultStartDate(), to: getDefaultEndDate() });
      storeSizeTrendsPreferences({ from: undefined, to: undefined });
      return;
    }
    if (!range.to) return;
    const from = new Date(range.from);
    from.setHours(0, 0, 0, 0);
    const to = new Date(range.to);
    to.setHours(23, 59, 59, 999);
    setDateRange({ from, to });
    storeSizeTrendsPreferences({ from: from.toISOString(), to: to.toISOString() });
  };

  const dateRangeLabel =
    dateRange?.from && dateRange?.to
      ? `${formatDateTime(dateRange.from, SHORT_DATE)} → ${formatDateTime(dateRange.to, SHORT_DATE)}`
      : t("filter.date_range", "Date Range");

  return (
    <div className="flex flex-col w-full animate-in fade-in duration-500">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <HardDrive size={28} className="text-primary shrink-0" />
          <h2 className="text-xl sm:text-xl font-bold text-white tracking-tight">
            {t("stats.library_size_trends", "Library Size Trends")}
          </h2>
        </div>
        <div className="grid grid-cols-1 min-[440px]:grid-cols-2 gap-2 sm:flex sm:items-end sm:gap-3">
          <Popover className="relative min-w-0 min-[440px]:col-span-2 sm:flex-none">
            <PopoverButton
              disabled={loading}
              className={cn(
                "relative w-full flex items-center bg-surface/80 backdrop-blur-md border border-border rounded-xl py-2.5 pl-10 pr-10 text-sm font-bold text-gray-200 shadow-sm transition-all cursor-pointer hover:border-border-strong data-open:border-primary disabled:opacity-50 disabled:cursor-not-allowed",
                focusRing
              )}
            >
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-500">
                <CalendarRange size={16} />
              </span>
              <span className="min-w-0 flex-1 truncate text-left whitespace-nowrap">{dateRangeLabel}</span>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3.5 size-4 text-gray-500" />
            </PopoverButton>
            <PopoverPanel anchor="bottom end" className="z-50 [--anchor-gap:8px]">
              <DateRangePicker value={dateRange} onChange={handleDateRange} />
            </PopoverPanel>
          </Popover>
          <Select
            data={[
              { value: TrendInterval.Day, Icon: Calendar },
              { value: TrendInterval.Week, Icon: CalendarRange },
              { value: TrendInterval.Month, Icon: CalendarDays },
            ]}
            value={interval}
            onChange={(val) => {
              const next = (val as TrendInterval) ?? TrendInterval.Day;
              setTrendInterval(next);
              storeSizeTrendsPreferences({ interval: next });
            }}
            labelFn={(val) =>
              val === TrendInterval.Month
                ? t("statistics.monthly", "Monthly")
                : val === TrendInterval.Week
                  ? t("statistics.weekly", "Weekly")
                  : t("statistics.daily", "Daily")
            }
            disabled={loading}
          />
          <Select
            data={[
              { value: "size", Icon: HardDrive },
              { value: "count", Icon: Layers },
            ]}
            value={metric}
            onChange={(val) => {
              const next = (val as SizeMetric) ?? "size";
              setMetric(next);
              storeSizeTrendsPreferences({ metric: next });
            }}
            labelFn={(val) =>
              val === "count" ? t("statistics.item_count", "Item Count") : t("statistics.total_size", "Total Size")
            }
            disabled={loading}
          />
        </div>
      </div>

      {!loading && !error && chartData.length === 0 ? (
        <NoData
          Icon={HardDrive}
          title={t("empty.no_data", "No Data")}
          message={t("empty.no_library_size_history", "No library size history yet. It is recorded on each full sync.")}
        />
      ) : (
        <div className="bg-surface/40 border border-border rounded-3xl shadow-xl shadow-black/20 overflow-hidden flex flex-col p-6 sm:p-8">
          {loading ? (
            <div className="w-full h-[400px] flex flex-col items-center justify-center">
              <Spinner size={40} className="text-primary mb-4" />
              <span className="text-gray-400 font-medium tracking-wide">{t("common.loading", "Loading")}</span>
            </div>
          ) : error ? (
            <ErrorCard message={error} />
          ) : (
            <div className="w-full h-full min-h-[300px] [&_.recharts-wrapper]:outline-none [&_.recharts-wrapper_*]:outline-none">
              <ResponsiveContainer width="100%" height="100%" minHeight={400}>
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    {chartSeries.map((series) => (
                      <linearGradient key={series.gradientId} id={series.gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={series.color} stopOpacity={0.6} />
                        <stop offset="95%" stopColor={series.color} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>

                  <CartesianGrid strokeDasharray="3 3" stroke={themeChartColors.grid} vertical={false} />

                  <XAxis
                    dataKey="key"
                    stroke={themeChartColors.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={12}
                    tickFormatter={formatTick}
                  />

                  <YAxis
                    stroke={themeChartColors.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={12}
                    width={metric === "size" ? 72 : 60}
                    tickFormatter={(val) => {
                      if (val === 0) return "0";
                      if (metric === "size") return formatAxisBytes(val);
                      return val > 999 ? `${(val / 1000).toFixed(1)}k` : val;
                    }}
                  />

                  <Tooltip
                    content={<CustomTooltip formatValue={formatValue} formatLabel={formatLabel} />}
                    cursor={{ stroke: themeChartColors.cursor, strokeWidth: 1, strokeDasharray: "4 4" }}
                  />

                  {/* One library needs no legend */}
                  {!libraryId && (
                    <Legend
                      content={<CustomLegend hiddenSeries={hiddenSeries} onToggle={toggleSeries} />}
                      verticalAlign="top"
                      height={60}
                    />
                  )}

                  {chartSeries.map((series) => (
                    <Area
                      key={series.dataKey}
                      type="monotone"
                      dataKey={series.dataKey}
                      name={series.name}
                      stroke={series.color}
                      strokeWidth={3}
                      fillOpacity={1}
                      fill={`url(#${series.gradientId})`}
                      hide={!libraryId &&hiddenSeries.has(series.dataKey)}
                      zIndex={series.zIndex}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label, formatValue, formatLabel }: any) => {
  if (!active || !payload?.length) return null;

  const entries = payload
    .filter((entry: any) => entry.value != null)
    .sort((a: any, b: any) => (b.value || 0) - (a.value || 0));
  const total = entries.reduce((sum: number, entry: any) => sum + (entry.value || 0), 0);

  return (
    <div className="bg-surface/95 backdrop-blur-xl border border-border p-4 rounded-2xl shadow-2xl shadow-black/60 min-w-[180px]">
      <p className="text-gray-200 font-bold mb-3 pb-3 border-b border-border/50 text-sm tracking-tight flex justify-between">
        <span>{formatLabel(label)}</span>
        <span className="text-accent ml-4">{formatValue(total)}</span>
      </p>
      <div className="space-y-2.5">
        {entries.map((entry: any, index: number) => (
          <div key={index} className="flex items-center justify-between gap-6 text-xs font-medium">
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: entry.color }}></span>
              <span className="text-gray-400">{entry.name}</span>
            </div>
            <span className="text-white font-mono font-bold tracking-tight">{formatValue(entry.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const CustomLegend = ({ payload, hiddenSeries, onToggle }: any) => (
  <div className="flex justify-end gap-x-6 gap-y-3 mb-6 flex-wrap pr-4">
    {payload.map((entry: any, index: number) => {
      const hidden = hiddenSeries.has(entry.dataKey);
      return (
        <button
          type="button"
          key={`item-${index}`}
          onClick={() => onToggle(entry.dataKey)}
          aria-pressed={!hidden}
          className={cn(
            "flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer rounded-md",
            hidden ? "text-gray-500 line-through hover:text-gray-400" : "text-gray-300 hover:text-white",
            focusRing
          )}
        >
          <span
            className={cn("w-3 h-3 rounded-full shadow-sm transition-opacity", hidden && "opacity-30")}
            style={{ backgroundColor: entry.color }}
          ></span>
          {entry.value}
        </button>
      );
    })}
  </div>
);
