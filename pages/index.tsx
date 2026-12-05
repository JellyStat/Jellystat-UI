import { useMemo, useState } from "react";
import Head from "next/head";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Activity, Film, Library, MonitorPlay, Tv, Users, type LucideIcon } from "lucide-react";
import Sessions from "@/components/Sessions/Sessions";
import RecentlyAdded from "@/components/RecentlyAdded/RecentlyAdded";
import LibraryOverview from "@/components/LibraryOverview/LibraryOverview";
import Dashboard, { DashboardWidget } from "@/components/Dashboard/Dashboard";
import { LeaderboardCard } from "@/components/WatchStatCard/LeaderboardCard";
import { useWatchStats } from "@/components/WatchStatCards/useWatchStats";
import { NumberField } from "@/components/ui";
import { GridifyQueryBuilder, ConditionalOperator as op } from "gridify-client";
import ItemTypes from "@/lib/models/enums/ItemTypes";
import Permissions from "@/lib/models/enums/Permissions";
import permissionsManager from "@/lib/permissionsManager";
import { DashboardLayout } from "@/lib/dashboard/layout";

type StatKey = keyof ReturnType<typeof useWatchStats>["data"];

// Titles and units are functions so each t() call keeps a literal key the translation extractor can find
type Leaderboard = {
  id: string;
  stat: StatKey;
  icon: LucideIcon;
  title: (t: TFunction) => string;
  unit: (t: TFunction) => string;
  adminOnly?: boolean;
};

const plays = (t: TFunction) => t("common.unit.plays", "Plays");
const users = (t: TFunction) => t("common.unit.users", "Users");

const leaderboards: Leaderboard[] = [
  {
    id: "leaderboard-viewed-movies",
    stat: "viewedMovies",
    icon: Film,
    title: (t) => t("watch_stat_cards.viewed_movies", "Most Viewed Movies"),
    unit: plays,
  },
  {
    id: "leaderboard-popular-movies",
    stat: "popularMovies",
    icon: Users,
    title: (t) => t("watch_stat_cards.popular_movies", "Most Popular Movies"),
    unit: users,
  },
  {
    id: "leaderboard-viewed-shows",
    stat: "viewedShows",
    icon: Tv,
    title: (t) => t("watch_stat_cards.viewed_shows", "Most Viewed Shows"),
    unit: plays,
  },
  {
    id: "leaderboard-popular-shows",
    stat: "popularShows",
    icon: Users,
    title: (t) => t("watch_stat_cards.popular_shows", "Most Popular Shows"),
    unit: users,
  },
  {
    id: "leaderboard-libraries",
    stat: "libraries",
    icon: Library,
    title: (t) => t("watch_stat_cards.viewed_libraries", "Most Viewed Libraries"),
    unit: plays,
  },
  {
    id: "leaderboard-clients",
    stat: "clients",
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
  },
  {
    id: "leaderboard-streams",
    stat: "streams",
    icon: Activity,
    title: (t) => t("watch_stat_cards.concurrent_streams", "Concurrent Streams"),
    unit: (t) => t("common.unit.streams", "Streams"),
  },
];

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
  const { data, loadingStates } = useWatchStats(days, isAdmin);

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
      render: () => <LeaderboardCard title={l.title(t)} unit={l.unit(t)} items={data[l.stat]} icon={l.icon} loading={loadingStates[l.stat]} />,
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
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-2">{t("common.days", "Days")}:</label>
                <NumberField
                  value={days}
                  min={1}
                  max={999}
                  onChange={(value) => changeDays(value ?? 1)}
                  className="w-20 appearance-none bg-background border border-transparent hover:border-gray-500 focus:border-primary rounded-lg px-2 py-1.5 text-sm font-bold text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-primary "
                />
              </div>
            )
          }
        />
      </div>
    </>
  );
}
