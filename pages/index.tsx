import { useMemo, useState } from "react";
import Head from "next/head";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Activity, Cpu, Film, Library, MonitorPlay, MonitorSmartphone, Music, Tv, Users, type LucideIcon } from "lucide-react";
import Sessions from "@/components/Sessions/Sessions";
import RecentlyAdded from "@/components/RecentlyAdded/RecentlyAdded";
import LibraryOverview from "@/components/LibraryOverview/LibraryOverview";
import Dashboard, { DashboardWidget } from "@/components/Dashboard/Dashboard";
import { LeaderboardCard } from "@/components/WatchStatCard/LeaderboardCard";
import { useWatchStat, type WatchStat } from "@/components/WatchStatCards/useWatchStats";
import { NumberField } from "@/components/ui";
import { GridifyQueryBuilder, ConditionalOperator as op } from "gridify-client";
import ItemTypes from "@/lib/models/enums/ItemTypes";
import Permissions from "@/lib/models/enums/Permissions";
import permissionsManager from "@/lib/permissionsManager";
import { DashboardLayout, type WidgetMetric, type WidgetPlacement } from "@/lib/dashboard/layout";

// Titles and units are functions so each t() call keeps a literal key the translation extractor can find
type Leaderboard = {
  id: string;
  stat: WatchStat;
  icon: LucideIcon;
  title: (t: TFunction) => string;
  unit: (t: TFunction) => string;
  adminOnly?: boolean;
  // Can rank by play duration as well as by its count
  metrics?: boolean;
};

const plays = (t: TFunction) => t("common.unit.plays", "Plays");
const users = (t: TFunction) => t("common.unit.users", "Users");

const leaderboards: Leaderboard[] = [
  {
    id: "leaderboard-viewed-movies",
    stat: "viewedMovies",
    metrics: true,
    icon: Film,
    title: (t) => t("watch_stat_cards.viewed_movies", "Most Viewed Movies"),
    unit: plays,
  },
  {
    id: "leaderboard-popular-movies",
    stat: "popularMovies",
    metrics: true,
    icon: Users,
    title: (t) => t("watch_stat_cards.popular_movies", "Most Popular Movies"),
    unit: users,
  },
  {
    id: "leaderboard-viewed-shows",
    stat: "viewedShows",
    metrics: true,
    icon: Tv,
    title: (t) => t("watch_stat_cards.viewed_shows", "Most Viewed Shows"),
    unit: plays,
  },
  {
    id: "leaderboard-popular-shows",
    stat: "popularShows",
    metrics: true,
    icon: Users,
    title: (t) => t("watch_stat_cards.popular_shows", "Most Popular Shows"),
    unit: users,
  },
  {
    id: "leaderboard-viewed-music",
    stat: "viewedMusic",
    metrics: true,
    icon: Music,
    title: (t) => t("watch_stat_cards.viewed_music", "Most Listened Music"),
    unit: plays,
  },
  {
    id: "leaderboard-popular-music",
    stat: "popularMusic",
    metrics: true,
    icon: Users,
    title: (t) => t("watch_stat_cards.popular_music", "Most Popular Music"),
    unit: users,
  },
  {
    id: "leaderboard-libraries",
    stat: "libraries",
    metrics: true,
    icon: Library,
    title: (t) => t("watch_stat_cards.viewed_libraries", "Most Viewed Libraries"),
    unit: plays,
  },
  {
    id: "leaderboard-clients",
    stat: "clients",
    metrics: true,
    icon: MonitorPlay,
    title: (t) => t("watch_stat_cards.used_clients", "Most Used Clients"),
    unit: plays,
  },
  // Non-admins only see their own data, so a user leaderboard is pointless for them
  {
    id: "leaderboard-users",
    stat: "users",
    icon: Users,
    title: (t) => t("watch_stat_cards.active_users", "Most Active Users"),
    unit: plays,
    adminOnly: true,
    metrics: true,
  },
  {
    id: "leaderboard-streams",
    stat: "streams",
    icon: Activity,
    title: (t) => t("watch_stat_cards.concurrent_streams", "Concurrent Streams"),
    unit: (t) => t("common.unit.streams", "Streams"),
  },
  {
    id: "leaderboard-transcode-reasons",
    stat: "transcodeReasons",
    icon: Cpu,
    title: (t) => t("watch_stat_cards.transcode_reasons", "Transcode Reasons"),
    unit: plays,
  },
  {
    id: "leaderboard-transcode-devices",
    stat: "transcodeDevices",
    icon: MonitorSmartphone,
    title: (t) => t("watch_stat_cards.transcoding_devices", "Transcoding Devices"),
    unit: plays,
  },
];

function LeaderboardWidget({ leaderboard: l, days, metric }: { leaderboard: Leaderboard; days: number; metric: WidgetMetric }) {
  const { t } = useTranslation("common");
  const { items, loading } = useWatchStat(l.stat, days, metric);
  const duration = metric === "duration";
  return (
    <LeaderboardCard
      title={l.title(t)}
      unit={duration ? t("common.duration", "Duration") : l.unit(t)}
      items={items}
      icon={l.icon}
      loading={loading}
      duration={duration}
    />
  );
}

const recentlyAdded = new GridifyQueryBuilder()
  .addCondition("Type", op.NotEqual, ItemTypes.Season.toString())
  .and()
  .addCondition("Type", op.NotEqual, ItemTypes.Series.toString())
  .and()
  .addCondition("Type", op.NotEqual, ItemTypes.Unknown.toString())
  .build();

export default function HomePage() {
  const { t } = useTranslation("common");
  const [days, setDays] = useState<number>(() => {
    const stored = parseInt(localStorage.getItem("PREF_OVERVIEW_DAYS") ?? "", 10);
    return stored >= 1 && stored <= 999 ? stored : 30;
  });

  const changeDays = (value: number) => {
    setDays(value);
    localStorage.setItem("PREF_OVERVIEW_DAYS", value.toString());
  };
  const [isAdmin] = useState(() => permissionsManager.hasPermission(Permissions.Administrator));

  const available = useMemo(() => leaderboards.filter((l) => isAdmin || !l.adminOnly), [isAdmin]);

  // The overview as it was before it could be customized
  const defaults = useMemo<DashboardLayout>(
    () => ({
      version: 1,
      widgets: [
        ...available.map((l) => ({ id: l.id, width: "third" as const })),
        { id: "sessions", width: "full" },
        { id: "recently-added", width: "two-thirds" },
        { id: "libraries", width: "third" },
      ],
    }),
    [available],
  );

  const widgets: DashboardWidget[] = [
    ...available.map((l) => ({
      id: l.id,
      title: l.title(t),
      countLabel: l.metrics ? l.unit(t) : undefined,
      render: (p: WidgetPlacement) => <LeaderboardWidget leaderboard={l} days={days} metric={l.metrics ? (p.metric ?? "plays") : "plays"} />,
    })),
    { id: "sessions", title: t("sessions.active_streams", "Active Streams"), render: () => <Sessions /> },
    { id: "recently-added", title: t("recently_added.title", "Recently Added"), render: () => <RecentlyAdded gridify={recentlyAdded} /> },
    { id: "libraries", title: t("common.libraries", "Libraries"), render: () => <LibraryOverview /> },
  ];

  return (
    <>
      <Head>
        <title>{t("nav.overview", "Overview")} | Jellystat</title>
      </Head>

      <div className="animate-in fade-in duration-700 pb-12">
        <Dashboard
          widgets={widgets}
          defaults={defaults}
          toolbar={(visibleIds) =>
            available.some((l) => visibleIds.has(l.id)) && (
              <div className="flex items-center gap-3 bg-surface/60 backdrop-blur-md border border-border p-1.5 rounded-xl shadow-inner">
                <label className="text-xs font-bold text-fg-muted uppercase tracking-wider ml-2">{t("common.days", "Days")}:</label>
                <NumberField
                  value={days}
                  min={1}
                  max={999}
                  onChange={(value) => changeDays(value ?? 1)}
                  className="w-20 appearance-none bg-background border border-transparent hover:border-gray-500 focus:border-primary rounded-lg px-2 py-1.5 text-sm font-bold text-fg text-center focus:outline-none focus:ring-1 focus:ring-primary "
                />
              </div>
            )
          }
        />
      </div>
    </>
  );
}
