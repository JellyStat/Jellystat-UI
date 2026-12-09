import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Users, User as UserIcon, AlertCircle, Film } from "lucide-react";
import { toast } from "sonner";
import { GridifyQueryBuilder } from "gridify-client";

import client, { API_BASE } from "@/lib/api";
import { formatDateTime, formatShortDuration, formatTimeAgo, SHORT_DATE } from "@/lib/dateFormat";
import { TrackedUsers } from "@/lib/models/trackedUsers";
import useFilters from "@/components/DataTableFilters/useFilters";
import TextFilter from "@/components/DataTableFilters/TextFilter";
import BooleanFilter from "@/components/DataTableFilters/BooleanFilter";
import FilterItem from "@/components/DataTableFilters/FilterItem";
import { cn, PageHeader, Pagination, SortableTh, Spinner, Switch } from "@/components/ui";

const cardFocus = "focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary";

interface SortStatus {
  columnAccessor: string;
  direction: "asc" | "desc";
}

export default function UsersPage() {
  const { t } = useTranslation("common");

  // --- STATE ---
  const [userData, setUserData] = useState<TrackedUsers[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Sorting
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const recordsPerPage = 20;
  const totalPages = Math.ceil(pageCount / recordsPerPage) || 1;

  const [sortStatus, setSortStatus] = useState<SortStatus>({
    columnAccessor: "latestActivityDate",
    direction: "desc",
  });

  // Filters
  const { filter, addOrReplaceFilter, removeFilter, getFilterValueOrDefault, applyFiltersToQuery } = useFilters();

  // --- DATA FETCHING ---
  const fetchPage = useCallback(
    async (pageToLoad: number) => {
      setLoading(true);
      setError(null);
      try {
        const query = new GridifyQueryBuilder();
        query.setPage(pageToLoad);
        query.setPageSize(recordsPerPage);

        applyFiltersToQuery(query);
        query.addOrderBy(sortStatus.columnAccessor, sortStatus.direction === "desc");

        const builtQuery = query.build();
        const res = await client.Api.trackedUsers.get(builtQuery);

        setUserData(res?.data ?? []);
        setPageCount(res?.count ?? 0);
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setError(err?.message ?? t("errors.failed_to_load_users", "Failed to load users"));
      } finally {
        setLoading(false);
      }
    },
    [sortStatus, filter, applyFiltersToQuery],
  );

  useEffect(() => {
    fetchPage(page);
  }, [fetchPage, page]);

  // --- HANDLERS ---
  // Changing a filter can shrink the result set, so always go back to the first page
  const applyFilter = (key: string, value: FilterItem | null) => {
    if (value) addOrReplaceFilter(value);
    else removeFilter(key);
    setPage(1);
  };

  const handleSort = (accessor: string) => {
    setSortStatus((prev) => ({
      columnAccessor: accessor,
      direction: prev.columnAccessor === accessor && prev.direction === "desc" ? "asc" : "desc",
    }));
    setPage(1); // Reset to page 1 on sort change
  };

  const toggleUserTracking = async (userId: string, tracked: boolean) => {
    const targetUser = userData.find((u) => u.id === userId);
    if (!targetUser) return;

    // Optimistic UI Update
    targetUser.tracked = tracked;
    setUserData((prev) => prev.map((u) => (u.id === userId ? targetUser : u)));

    try {
      await client.Api.trackedUsers.post([targetUser]);
      toast.success(
        tracked
          ? t("users.tracking_enabled", "Tracking enabled for {{username}}", { username: targetUser.username })
          : t("users.tracking_disabled", "Tracking disabled for {{username}}", { username: targetUser.username }),
      );
    } catch (err: any) {
      // Revert optimistic update on failure
      setUserData((prev) =>
        prev.map((u) => {
          if (u.id === userId) return { ...u, tracked: !tracked };
          return u;
        }),
      );
      toast.error(t("errors.failed_to_update_tracking_error", "Failed to update tracking: {{error}}", { error: err?.message ?? String(err) }));
    }
  };

  // --- RENDER HELPERS ---
  const formatEpisode = (user: TrackedUsers) => {
    const item = user.item;
    const name = user.latestActivity?.name ?? t("common.unknown", "Unknown");
    if (item?.parentIndex == null || item?.index == null) return name;
    return `S${item.parentIndex.toString().padStart(2, "0")}E${item.index.toString().padStart(2, "0")} - ${name}`;
  };

  const formatLastWatched = (user: TrackedUsers) => {
    const activity = user.latestActivity;
    if (!activity || !activity.dateCreated) return "-";

    return activity.seriesName
      ? `${activity.seriesName} : ${formatEpisode(user)}`
      : (activity.name ?? t("common.unknown", "Unknown"));
  };

  const formatLastActivityDate = (user: TrackedUsers) => {
    const activity = user.latestActivity;
    if (!activity || !activity.dateCreated) return "-";

    // Safely invoke prototype extension if available, fallback to simple date
    try {
      const difference = Date.now() - new Date(activity.dateCreated).getTime();
      return (difference as any).formatTimeDifference?.() || formatDateTime(activity.dateCreated, SHORT_DATE);
    } catch {
      return formatDateTime(activity.dateCreated, SHORT_DATE);
    }
  };

  const renderAvatar = (user: TrackedUsers) => (
    <div className="w-10 h-10 mx-auto rounded-full bg-surface border border-border shadow-inner overflow-hidden flex items-center justify-center shrink-0">
      {user.imageTag ? (
        <img
          src={`${API_BASE}/Proxy/Images/User/Primary?ServerId=${encodeURIComponent(user.serverId ?? "")}&Id=${encodeURIComponent(user.id)}&Width=80`}
          alt={user.username}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = "none";
          }}
        />
      ) : (
        <UserIcon size={20} className="text-gray-500" />
      )}
    </div>
  );

  const renderTrackedToggle = (user: TrackedUsers, className?: string) => (
    <Switch
      className={className}
      checked={!!user.tracked}
      onChange={(checked) => toggleUserTracking(user.id, checked)}
      label={<span className="sr-only">{t("common.tracked", "Tracked")}</span>}
    />
  );

  const renderCard = (user: TrackedUsers) => {
    const activity = user.latestActivity?.itemId ? user.latestActivity : null;
    const posterUrl =
      activity &&
      `${API_BASE}/Proxy/Images/Items/Primary?Id=${encodeURIComponent(activity.seriesId ?? activity.itemId ?? "")}&Width=160&ServerId=${encodeURIComponent(user.serverId ?? "")}`;

    return (
      <div key={user.id} className="bg-surface border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-4 px-3.5">
          <Link href={`/users/${user.id}`} className={cn("flex-1 min-w-0 flex items-center gap-3 py-3.5", cardFocus)}>
            <div className={cn("shrink-0", !user.tracked && "opacity-50")}>{renderAvatar(user)}</div>
            <div className="min-w-0">
              <div className={cn("text-sm font-bold truncate", user.tracked ? "text-gray-100" : "text-gray-400")}>
                {user.username}
              </div>
              <div className="text-xs text-gray-500 truncate">
                {activity
                  ? [formatTimeAgo(activity.dateCreated), activity.client].filter(Boolean).join(" \u00b7 ")
                  : t("empty.no_activity_found", "No activity found")}
              </div>
            </div>
          </Link>
          {/* Keeps the switch's size but gives it a 52x44px tap area */}
          {renderTrackedToggle(
            user,
            "shrink-0 gap-0 [&>button]:after:absolute [&>button]:after:-inset-x-2.25 [&>button]:after:-inset-y-3.25",
          )}
        </div>

        {activity && posterUrl && (
          <Link
            href={`/libraries/items/${activity.itemId}`}
            className={cn("mx-3.5 p-2 flex items-center gap-3 bg-background rounded-lg", cardFocus)}
          >
            <div className="relative w-8 h-12 shrink-0 rounded overflow-hidden bg-surface-hover flex items-center justify-center">
              <Film size={16} className="text-gray-500" />
              <img
                key={posterUrl}
                src={posterUrl}
                alt=""
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
            <div className="min-w-0 text-xs text-gray-500">
              <div className="truncate">{t("common.last_watched", "Last Watched")}</div>
              <div className="text-sm font-bold text-gray-200 truncate">
                {activity.seriesName || activity.name || t("common.unknown", "Unknown")}
              </div>
              {activity.seriesName && <div className="truncate">{formatEpisode(user)}</div>}
            </div>
          </Link>
        )}

        {(activity || !!user.playCount) && (
          <dl
            className={cn(
              "grid grid-cols-2 divide-x divide-border px-3.5 pt-3 pb-3.5 tabular-nums",
              user.tracked ? "text-gray-100" : "text-gray-400",
            )}
          >
            <div className="flex flex-col-reverse">
              <dt className="text-xs text-gray-500">{t("common.unit.plays", "Plays")}</dt>
              <dd className="font-bold">{(user.playCount || 0).toLocaleString()}</dd>
            </div>
            <div className="pl-3.5 flex flex-col-reverse">
              <dt className="text-xs text-gray-500">{t("users.watch_time", "Watch Time")}</dt>
              <dd className="font-bold">{formatShortDuration(user.playDuration) || "-"}</dd>
            </div>
          </dl>
        )}
      </div>
    );
  };

  return (
    <>
      <Head>
        <title>{t("common.unit.users", "Users")} | Jellystat</title>
      </Head>

      <div className="space-y-6 animate-in fade-in duration-500 max-w-[1600px] mx-auto pb-12">
        {/* Header */}
        <PageHeader
          iconTone="accent"
          icon={<Users size={28} />}
          title={t("common.unit.users", "Users")}
          description={t("users.tracking_desc", "Manage tracked users and view individual playback statistics.")}
        />

        {/* Main Table Container */}
        <div className="md:bg-surface md:border md:border-border md:rounded-2xl md:shadow-xl md:shadow-black/20 overflow-hidden flex flex-col relative min-h-[400px]">
          {/* Loading Overlay */}
          {loading && (
            <div className="absolute inset-0 z-20 bg-surface/50 backdrop-blur-sm flex flex-col items-center justify-center animate-in fade-in">
              <Spinner size={40} className="text-primary mb-3" />
              <span className="text-sm font-bold text-gray-300">{t("common.loading", "Loading")}</span>
            </div>
          )}

          {/* Error Overlay */}
          {error && (
            <div className="absolute inset-0 z-20 bg-surface/90 backdrop-blur-md flex flex-col items-center justify-center animate-in fade-in p-6">
              <AlertCircle size={40} className="text-danger mb-3" />
              <span className="text-lg font-bold text-danger mb-1">{t("errors.failed_to_load", "Failed to load")}</span>
              <span className="text-sm text-gray-400 text-center max-w-md">{error}</span>
            </div>
          )}

          {/* Mobile: filter + card list */}
          <div className="md:hidden pb-3">
            <TextFilter
              keyName="userName"
              value={getFilterValueOrDefault("userName", "") as string}
              onChange={(val) => applyFilter("userName", val)}
            />
          </div>
          <div className="md:hidden flex-1 pb-3 flex flex-col gap-3">
            {!loading && userData.length === 0 ? (
              <div className="p-12 text-center text-gray-500">
                <Users size={40} className="mx-auto mb-3 opacity-20" />
                <span className="font-medium">{t("empty.no_users_found", "No users found")}</span>
              </div>
            ) : (
              userData.map(renderCard)
            )}
          </div>

          <div className="hidden md:block overflow-x-auto custom-scrollbar flex-1">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-background/80 border-b border-border text-xs font-bold text-gray-500 uppercase tracking-wider select-none">
                  <th className="p-3 w-16 text-center">{t("users.avatar", "Avatar")}</th>
                  <SortableHeader
                    label={t("common.user", "User")}
                    accessor="username"
                    currentSort={sortStatus}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    label={t("common.tracked", "Tracked")}
                    accessor="tracked"
                    currentSort={sortStatus}
                    onSort={handleSort}
                  />
                  <th className="p-3 cursor-default">{t("common.last_watched", "Last Watched")}</th>
                  <th className="p-3 cursor-default">{t("common.client", "Client")}</th>
                  <SortableHeader
                    label={t("common.unit.plays", "Plays")}
                    accessor="playCount"
                    currentSort={sortStatus}
                    onSort={handleSort}
                    align="center"
                  />
                  <SortableHeader
                    label={t("users.watch_time", "Watch Time")}
                    accessor="playDuration"
                    currentSort={sortStatus}
                    onSort={handleSort}
                    align="right"
                  />
                  <SortableHeader
                    label={t("users.last_activity", "Last Activity")}
                    accessor="latestActivityDate"
                    currentSort={sortStatus}
                    onSort={handleSort}
                    align="right"
                  />
                </tr>

                {/* Filter Row */}
                <tr className="bg-background/40 border-b border-border shadow-inner">
                  <th className="p-2 border-r border-border/50"></th>
                  <th className="p-2 border-r border-border/50 font-normal">
                    <TextFilter
                      keyName="userName"
                      value={getFilterValueOrDefault("userName", "") as string}
                      onChange={(val) => applyFilter("userName", val)}
                    />
                  </th>
                  <th className="p-2 border-r border-border/50 font-normal">
                    <BooleanFilter
                      keyName="tracked"
                      label={t("common.tracked", "Tracked")}
                      value={getFilterValueOrDefault("tracked", null) as boolean | null}
                      onChange={(val) => applyFilter("tracked", val)}
                    />
                  </th>
                  <th colSpan={5} className="p-2"></th>
                </tr>
              </thead>

              <tbody>
                {!loading && userData.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-16 text-center text-gray-500">
                      <Users size={48} className="mx-auto mb-4 opacity-20" />
                      <span className="font-medium text-lg">{t("empty.no_users_found", "No users found")}</span>
                    </td>
                  </tr>
                ) : (
                  userData.map((user) => (
                    <tr key={user.id} className="border-b border-border transition-colors hover:bg-surface-hover">
                      {/* Avatar */}
                      <td className="p-3 text-center">{renderAvatar(user)}</td>

                      <td className="p-3 text-sm font-bold text-gray-200">
                        <Link
                          href={`/users/${user.id}`}
                          className="text-sm font-bold text-gray-100 hover:text-accent transition-colors"
                        >
                          {user.username}
                        </Link>
                      </td>

                      {/* Tracked Toggle Switch */}
                      <td className="p-3">{renderTrackedToggle(user)}</td>

                      <td className="p-3 whitespace-normal min-w-[200px] max-w-[320px]">
                        {user.latestActivity?.itemId ? (
                          <Link
                            href={`/libraries/items/${user.latestActivity.itemId}`}
                            className="text-sm font-bold text-gray-100 hover:text-accent transition-colors line-clamp-2 leading-tight"
                            title={formatLastWatched(user)}
                          >
                            {formatLastWatched(user)}
                          </Link>
                        ) : (
                          <span className="text-gray-500 text-sm">-</span>
                        )}
                      </td>

                      <td className="p-3 text-xs text-gray-400">{user.latestActivity?.client ?? "-"}</td>

                      <td className="p-3 text-center text-sm font-bold text-gray-200 tabular-nums">{user.playCount || 0}</td>

                      <td className="p-3 text-right text-xs font-mono text-gray-400">
                        {user.playDuration?.secondsToDurationString?.() || "-"}
                      </td>

                      <td className="p-3 text-right text-xs font-mono text-gray-400">{formatLastActivityDate(user)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            className="shrink-0"
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            summary={
              <>
                {t("users.total_users", "Total Users:")} <span className="text-white">{pageCount}</span>
              </>
            }
            labels={{
              first: t("common.first", "First"),
              prev: t("common.prev", "Prev"),
              next: t("common.next", "Next"),
              last: t("common.last", "Last"),
              pageOf: t("common.page_info", "Page {{page}} of {{totalPages}}", { page, totalPages }),
            }}
          />
        </div>
      </div>
    </>
  );
}

// --- SUB-COMPONENTS ---
function SortableHeader({ label, accessor, currentSort, onSort, align = "left" }: any) {
  return (
    <SortableTh
      sorted={currentSort.columnAccessor === accessor ? currentSort.direction : undefined}
      onSort={() => onSort(accessor)}
      align={align}
    >
      {label}
    </SortableTh>
  );
}
