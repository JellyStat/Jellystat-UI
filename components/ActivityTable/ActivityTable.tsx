import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { GridifyQueryBuilder, ConditionalOperator as op } from "gridify-client";
import { toast } from "sonner";
import {
  ActivityIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowRight,
  ArrowDown,
  Search,
  Cpu,
  CheckCircle2,
  AlertCircle,
  MonitorPlay,
  Info,
  RefreshCcw,
  RefreshCw,
  Trash2,
  FilterX,
} from "lucide-react";

import Activity from "@/lib/models/activity";
import ItemTypes from "@/lib/models/enums/ItemTypes";
import client from "@/lib/api";
import { BaseTranscodingInfo } from "@/lib/models/baseTranscodingInfo";
import useFilters from "../DataTableFilters/useFilters";
import TextFilter from "../DataTableFilters/TextFilter";
import DateFilter from "../DataTableFilters/DateFilter";
import FilterItem, { DatesRangeValue, NumberFilterType, NumberRangeValue } from "../DataTableFilters/FilterItem";
import { ActivityMobileRow } from "./ActivityMobileRow";
import { isDirectStream } from "./activityRow";
import { IpLookupModal } from "./IpLookUpModal";
import { StreamInfoModal } from "./StreamInfoModal";
import { isRemoteIp } from "./isRemoteIp";
import BooleanFilter from "../DataTableFilters/BooleanFilter";
import NumberFilter from "../DataTableFilters/NumberFilter";
import ConfirmationDialogButton from "@/components/ConfirmationDialogButton";
import LibraryFilter from "./LibraryFilter";
import permissionsManager from "@/lib/permissionsManager";
import Permissions from "@/lib/models/enums/Permissions";
import type { LibrariesWithStats } from "@/lib/models/librariesWithStats";
import { formatDateTime } from "@/lib/dateFormat";
import { Button, Pagination, Select, SortableTh, Spinner } from "@/components/ui";

const LIBRARY_FILTER_STORAGE_KEY = "PREF_ACTIVITY_LIBRARY_FILTER";

function readStoredLibraryFilter(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LIBRARY_FILTER_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

// Two dropdowns share a row on phones, so they use smaller text and padding
const MOBILE_SELECT_CLASS = "flex-1 min-w-0 [&_button]:h-11 [&_button]:pl-3 [&_button]:pr-8 [&_button]:text-xs";

interface SortStatus {
  columnAccessor: string;
  direction: "asc" | "desc";
}

type Props = {
  gridify?: GridifyQueryBuilder | null;
  GroupResults?: boolean;
  /** Show the library picker (used on the main Activity page). */
  showLibraryFilter?: boolean;
};

export function ActivityTable({ gridify, GroupResults, showLibraryFilter = false }: Props) {
  const { t } = useTranslation("common");

  // --- STATE ---
  const [activityData, setActivityData] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Sorting
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);

  const [recordsPerPage, setRecordsPerPage] = useState(
    localStorage.getItem("jellystat_recordsPerPage")
      ? parseInt(localStorage.getItem("jellystat_recordsPerPage") ?? "20", 10)
      : 20,
  );
  // const recordsPerPage = 20;
  const totalPages = Math.ceil(pageCount / recordsPerPage) || 1;

  const [sortStatus, setSortStatus] = useState<SortStatus>({
    columnAccessor: "dateCreated",
    direction: "desc",
  });

  const pageCountOptions = [10, 20, 50, 100];

  const [expandedActivityIds, setExpandedActivityIds] = useState<string[]>([]);

  // Admin-only row selection for deleting activity
  const [isAdmin] = useState(() => {
    try {
      return permissionsManager.hasPermission(Permissions.Administrator);
    } catch {
      return false;
    }
  });
  // Selected play id -> its server id. Kept across page, sort and filter changes until deleted or cleared.
  const [selected, setSelected] = useState<Record<string, string | undefined>>({});
  const selectedIds = Object.keys(selected);
  const [deleting, setDeleting] = useState(false);
  // Mobile only: rows show checkboxes instead of opening when tapped
  const [selectMode, setSelectMode] = useState(false);
  // Mobile only: page size and jump-to-page controls, behind the page number
  const [showPager, setShowPager] = useState(false);

  // Library filter (empty = all libraries)
  const [libraries, setLibraries] = useState<LibrariesWithStats[]>([]);
  const [libraryIds, setLibraryIds] = useState<string[]>(() => (showLibraryFilter ? readStoredLibraryFilter() : []));

  // Stream info modal
  const [streamModalOpen, setStreamModalOpen] = useState(false);
  const [streamModalActivity, setStreamModalActivity] = useState<Activity | null>(null);

  const openStreamModal = (activity: Activity) => {
    setStreamModalActivity(activity);
    setStreamModalOpen(true);
  };

  // Filter Hook
  const { filter, addOrReplaceFilter, removeFilter, clearFilters, getFilterValueOrDefault, applyFiltersToQuery } =
    useFilters();
  // Bumped on "Clear filters" to remount the filter inputs, which keep their own text.
  const [filterResetKey, setFilterResetKey] = useState(0);
  const activeFilterCount = filter.filter((f) => f.value != null).length;

  // --- DATA FETCHING ---
  // Each request gets an id so a slower, older response can't overwrite a newer one.
  const latestRequestId = useRef(0);
  const fetchPage = useCallback(
    async (pageToLoad: number) => {
      const requestId = ++latestRequestId.current;
      setLoading(true);
      setError(null);
      try {
        const query: GridifyQueryBuilder = gridify ? new GridifyQueryBuilder({ from: gridify }) : new GridifyQueryBuilder();
        query.setPage(pageToLoad);
        query.setPageSize(recordsPerPage);

        applyFiltersToQuery(query);

        if (libraryIds.length > 0) {
          if (query.build().filter) query.and();
          query.startGroup();
          libraryIds.forEach((id, i) => {
            if (i > 0) query.or();
            query.addCondition("LibraryId", op.Equal, id);
          });
          query.endGroup();
        }

        query.addOrderBy(sortStatus.columnAccessor, sortStatus.direction === "desc");

        const builtQuery = query.build();
        const res = await client.History.activity.get(builtQuery, { GroupResults: GroupResults });
        if (requestId !== latestRequestId.current) return;

        setActivityData(res?.data ?? []);
        setPageCount(res?.count ?? 0);
      } catch (err: any) {
        if (requestId !== latestRequestId.current) return;
        if (err?.name === "AbortError") return;
        setError(err?.message ?? t("errors.failed_to_load_data", "Failed to load data"));
      } finally {
        if (requestId === latestRequestId.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gridify, sortStatus, filter, GroupResults, recordsPerPage, libraryIds],
  );

  // A different base query can have fewer pages, so go back to the first one.
  useEffect(() => {
    setPage(1);
  }, [gridify]);

  useEffect(() => {
    if (!showLibraryFilter) return;
    client.Api.getLibraries(new GridifyQueryBuilder().addOrderBy("name").build())
      .then((res) => {
        const libs = res?.data ?? [];
        setLibraries(libs);
        // Drop stored ids for libraries that no longer exist
        setLibraryIds((prev) => {
          const valid = prev.filter((id) => libs.some((l) => l.id === id));
          return valid.length === prev.length ? prev : valid;
        });
      })
      .catch((err) => console.error("Failed to load libraries", err));
  }, [showLibraryFilter]);

  const changeLibraryFilter = (ids: string[]) => {
    setLibraryIds(ids);
    setPage(1);
    try {
      localStorage.setItem(LIBRARY_FILTER_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      /* ignore storage errors */
    }
  };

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
    setPage(1);
  };

  const toggleRow = (id: string) => {
    setExpandedActivityIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  // --- SELECTION (admin only) ---
  type SelectionEntry = [id: string, serverId: string | undefined];

  // A grouped row stands for every play in its group, so selecting it selects all of them
  const entriesForRow = (activity: Activity, isSubRow: boolean): SelectionEntry[] => {
    if (!isSubRow && activity.groupedResults && activity.groupedResults.length > 0) {
      return activity.groupedResults
        .filter((a) => !!a.id)
        .map((a): SelectionEntry => [a.id!, a.serverId ?? activity.serverId]);
    }
    return activity.id ? [[activity.id, activity.serverId]] : [];
  };

  const isSelected = (id: string) => Object.prototype.hasOwnProperty.call(selected, id);

  const pageEntries = activityData.flatMap((a) => entriesForRow(a, false));
  const allPageSelected = pageEntries.length > 0 && pageEntries.every(([id]) => isSelected(id));
  const somePageSelected = pageEntries.some(([id]) => isSelected(id));

  const toggleEntries = (entries: SelectionEntry[]) => {
    setSelected((prev) => {
      const allSelected = entries.every(([id]) => Object.prototype.hasOwnProperty.call(prev, id));
      const next = { ...prev };
      for (const [id, serverId] of entries) {
        if (allSelected) delete next[id];
        else next[id] = serverId;
      }
      return next;
    });
  };

  const clearSelection = () => setSelected({});

  const exitSelectMode = () => {
    clearSelection();
    setSelectMode(false);
  };

  const deleteSelected = async () => {
    const entries = Object.entries(selected);
    if (entries.length === 0) return;

    // The delete endpoint is per server, so group the selected plays by their server
    const byServer = new Map<string | undefined, string[]>();
    for (const [id, serverId] of entries) {
      byServer.set(serverId, [...(byServer.get(serverId) ?? []), id]);
    }

    setDeleting(true);
    try {
      for (const [serverId, ids] of byServer) {
        await client.History.activity.delete(serverId, ids);
      }
      toast.success(t("common.activity_deleted", "Deleted {{count}} activity records", { defaultValue_one: "Deleted {{count}} activity record", count: entries.length }));
      exitSelectMode();
      await fetchPage(page);
    } catch (err: any) {
      console.error(err);
      toast.error(t("errors.failed_to_delete_activity_error", "Failed to delete activity: {{error}}", { error: err?.message ?? String(err) }));
    } finally {
      setDeleting(false);
    }
  };

  // Hidden until the row is hovered or the box is ticked; always shown on touch screens (no hover)
  const checkboxClass =
    "w-4 h-4 cursor-pointer accent-primary transition-opacity opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 checked:opacity-100 indeterminate:opacity-100 [@media(hover:none)]:opacity-100";

  const renderCheckbox = (entries: SelectionEntry[], label: string, className = checkboxClass) => {
    const checked = entries.length > 0 && entries.every(([id]) => isSelected(id));
    const partial = !checked && entries.some(([id]) => isSelected(id));
    return (
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = partial;
        }}
        onChange={() => toggleEntries(entries)}
        disabled={deleting || entries.length === 0}
        className={className}
      />
    );
  };

  // --- RENDER HELPERS ---
  const formatTranscode = (activity: Activity) => {
    const transcodingInfo = activity.transcodingInfo as BaseTranscodingInfo;
    const isTranscoding = activity.directPlay === false;
    if (isDirectStream(activity)) {
      return (
        <span className="inline-flex items-center text-xs font-bold uppercase tracking-wider text-info bg-info/10 border border-info/20 px-2 py-0.5 rounded shadow-inner">
          <ArrowRight size={10} className="mr-1" /> {t("stream.direct_stream", "Direct Stream")}
        </span>
      );
    }
    if (!transcodingInfo) {
      if (isTranscoding) {
        return (
          <span className="inline-flex items-center text-xs font-bold uppercase tracking-wider text-warning bg-warning/10 border border-warning/20 px-2 py-0.5 rounded shadow-inner">
            <Cpu size={10} className="mr-1" /> {t("common.transcode", "Transcode")}
          </span>
        );
      }
      return (
        <span className="inline-flex items-center text-xs font-bold uppercase tracking-wider text-accent bg-accent/10 border border-accent/20 px-2 py-0.5 rounded shadow-inner">
          <CheckCircle2 size={10} className="mr-1" /> {t("common.direct", "Direct")}
        </span>
      );
    }

    let display = t("common.transcode", "Transcode");
    if (transcodingInfo.isVideoDirect === false) display += " (V)";
    if (transcodingInfo.isAudioDirect === false) display += " (A)";

    return (
      <span className="inline-flex items-center text-xs font-bold uppercase tracking-wider text-warning bg-warning/10 border border-warning/20 px-2 py-0.5 rounded shadow-inner">
        <Cpu size={10} className="mr-1" /> {display}
      </span>
    );
  };

  const renderRow = (activity: Activity, isSubRow = false) => {
    const hasGroup = !isSubRow && activity.groupedResults && activity.groupedResults.length > 1;
    const isExpanded = expandedActivityIds.includes(activity.id ?? "");

    return (
      <tr
        key={activity.id}
        className={`group/row border-b border-border transition-colors hover:bg-surface-hover ${isSubRow ? "bg-background/40" : "bg-transparent"}`}
      >
        {isAdmin && (
          <td className="w-10 pl-4 pr-1 text-center">
            {renderCheckbox(entriesForRow(activity, isSubRow), t("activity.select_row", "Select activity"))}
          </td>
        )}
        <td className={`w-12 ${isSubRow ? "text-left" : "text-center"}`}>
          {!isSubRow && hasGroup ? (
            <button
              onClick={() => toggleRow(activity.id ?? "")}
              className="p-1 rounded hover:bg-surface border border-transparent hover:border-border text-gray-400 hover:text-white transition-all cursor-pointer"
            >
              {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
            </button>
          ) : isSubRow ? (
            <div className="flex items-center justify-start ml-4">
              <span className="inline-block w-1 h-10  bg-primary rounded" />
            </div>
          ) : null}
        </td>

        <td className="p-3 whitespace-normal max-w-[320px]">
          <Link
            href={`/users/${activity.userId}`}
            className="text-sm font-bold text-gray-200 hover:text-accent transition-colors line-clamp-2 leading-tight"
            title={activity.userName}
          >
            {activity.userName}
          </Link>
        </td>
        <td className="p-3 text-xs font-mono text-gray-500">
          {activity.ipAddress && isRemoteIp(activity.ipAddress) ? (
            <IpLookupModal ip={activity.ipAddress} />
          ) : (
            activity.ipAddress
          )}
        </td>

        <td className="p-3 whitespace-normal min-w-[200px] max-w-[320px]">
          {activity.itemType === ItemTypes.TvChannel ? (
            // Live TV channels have no library item page to link to
            <span
              className="text-sm font-bold text-gray-200 line-clamp-2 leading-tight"
              title={activity.fullName || activity.name}
            >
              {activity.fullName || activity.name}
            </span>
          ) : (
            <Link
              href={`/libraries/items/${activity.itemId}`}
              className="text-sm font-bold text-gray-200 hover:text-accent transition-colors line-clamp-2 leading-tight"
              title={activity.fullName || activity.name}
            >
              {activity.fullName || activity.name}
            </Link>
          )}
        </td>

        <td className="p-3">
          <button
            onClick={() => openStreamModal(activity)}
            className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-accent transition-colors cursor-pointer underline decoration-dotted decoration-gray-500 underline-offset-4 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
            title={t("activity.view_stream_info", "View stream details")}
          >
            <Info size={12} aria-hidden="true" className="shrink-0" />
            {activity.client}
          </button>
        </td>
        <td className="p-3">
          <button
            onClick={() => openStreamModal(activity)}
            className="cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
            title={t("activity.view_stream_info", "View stream details")}
          >
            {formatTranscode(activity)}
          </button>
        </td>
        <td className="p-3 text-xs text-gray-400">{activity.device}</td>

        <td className="p-3 text-xs text-gray-400 font-mono">
          {formatDateTime(activity.dateCreated) || "-"}
        </td>

        <td className="p-3 text-center text-sm font-bold text-gray-200">{activity.playCount || 0}</td>

        <td className="p-3 text-right text-xs font-mono text-gray-400">
          {activity.playDuration?.secondsToDurationString?.() || "-"}
        </td>
      </tr>
    );
  };

  // Fixed-height row used on small screens instead of the wide table
  const renderMobileRow = (activity: Activity) => {
    const entries = entriesForRow(activity, false);
    const label = t("activity.select_row", "Select activity");
    const className = "w-5 h-5 cursor-pointer accent-primary scheme-dark";

    return (
      <ActivityMobileRow
        key={activity.id}
        activity={activity}
        open={expandedActivityIds.includes(activity.id ?? "")}
        onToggle={() => toggleRow(activity.id ?? "")}
        onStreamInfo={openStreamModal}
        selecting={selectMode}
        checkbox={renderCheckbox(entries, label, className)}
        showPlayCheckboxes={entries.some(([id]) => isSelected(id))}
        renderPlayCheckbox={(play) => renderCheckbox(entriesForRow(play, true), label, className)}
      />
    );
  };

  const sortOptions: { value: string; label: string }[] = [
    { value: "dateCreated", label: t("common.date_created", "Date Created") },
    { value: "userName", label: t("common.user", "User") },
    { value: "fullName", label: t("common.title", "Title") },
    { value: "client", label: t("common.client", "Client") },
    { value: "device", label: t("common.device", "Device") },
    { value: "playCount", label: t("common.unit.plays", "Plays") },
    { value: "playDuration", label: t("activity.total_playback", "Total Playback") },
  ];

  const deleteButton = (
    <ConfirmationDialogButton
      buttonElement={
        <>
          {deleting ? <Spinner size={16} className="" /> : <Trash2 size={16} />}
          {t("activity.delete_selected", "Delete ({{n}})", { n: selectedIds.length })}
        </>
      }
      dialogTitle={t("common.activity_delete_title", "Delete selected activity?")}
      description={t(
        "activity.confirm_delete_desc",
        "This permanently deletes {{count}} selected activity records, including any selected on other pages, and removes them from all statistics. This can't be undone.",
        { defaultValue_one: "This permanently deletes {{count}} selected activity record and removes it from all statistics. This can't be undone.", count: selectedIds.length },
      )}
      confirmText={t("common.delete", "Delete")}
      cancelText={t("common.cancel", "Cancel")}
      tone="danger"
      disabled={deleting}
      onConfirm={deleteSelected}
      className="flex items-center gap-2 bg-danger/10 hover:bg-danger text-danger hover:text-white border border-danger/20 hover:border-danger py-2 px-4 rounded-xl text-sm font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed"
    />
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Mobile: replaces the header while selecting */}
      {selectMode && (
        <div className="md:hidden flex items-center gap-2 min-h-11">
          <span className="flex-1 min-w-0 truncate text-base font-bold text-gray-200">
            {t("activity.n_selected", "{{n}} selected", { n: selectedIds.length })}
          </span>
          <Button variant="ghost" className="px-3" onClick={exitSelectMode} disabled={deleting}>
            {t("common.cancel", "Cancel")}
          </Button>
          {selectedIds.length > 0 && deleteButton}
        </div>
      )}

      {/* Header */}
      <div className={`${selectMode ? "hidden md:flex" : "flex"} flex-wrap items-center justify-between gap-3`}>
        <h2 className="text-xl sm:text-2xl font-bold text-gray-200 flex items-center gap-3 shrink-0">
          <ActivityIcon className="text-primary" size={28} />
          {t("activity.title", "Activity Log")}
        </h2>
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {isAdmin && selectedIds.length > 0 && <div className="hidden md:block">{deleteButton}</div>}
          {isAdmin && selectedIds.length > 0 && (
            <button
              type="button"
              onClick={clearSelection}
              disabled={deleting}
              className="hidden md:block py-2 px-3 rounded-xl text-sm font-bold text-gray-400 hover:text-white border border-border hover:border-gray-500 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {t("activity.clear_selection", "Clear selection")}
            </button>
          )}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() => {
                clearFilters();
                setFilterResetKey((k) => k + 1);
                setPage(1);
              }}
              className="flex items-center gap-2 py-2 px-3 rounded-xl text-sm font-bold text-gray-300 hover:text-white border border-border hover:border-gray-500 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
            >
              <FilterX size={16} aria-hidden="true" />
              <span className="sr-only md:not-sr-only">
                {t("activity.clear_filters", "Clear filters ({{n}})", { n: activeFilterCount })}
              </span>
            </button>
          )}
          {showLibraryFilter && (
            <LibraryFilter
              libraries={libraries}
              value={libraryIds}
              onChange={changeLibraryFilter}
              disabled={loading}
              className="hidden md:block"
            />
          )}
          {isAdmin && (
            <Button variant="ghost" className="md:hidden px-3" onClick={() => setSelectMode(true)}>
              {t("common.select", "Select")}
            </Button>
          )}
          <button
            type="button"
            onClick={() => fetchPage(page)}
            title={t("common.refresh", "Refresh")}
            aria-label={t("common.refresh", "Refresh")}
            className="flex items-center px-2.5 py-1 rounded-md shrink-0 cursor-pointer hover:text-primary-soft"
          >
            <RefreshCw />
          </button>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="bg-surface border border-border rounded-2xl shadow-xl shadow-black/20 overflow-hidden flex flex-col relative min-h-[400px]">
        {/* First load: nothing to show yet, so cover the table. */}
        {loading && activityData.length === 0 && (
          <div className="absolute inset-0 z-20 bg-surface/50 backdrop-blur-sm flex flex-col items-center justify-center animate-in fade-in">
            <Spinner size={40} className="text-primary mb-3" />
            <span className="text-sm font-bold text-gray-300">{t("common.loading", "Loading")}</span>
          </div>
        )}
        {/* Later loads keep the current rows visible. */}
        {loading && activityData.length > 0 && (
          <div role="status" className="absolute top-3 right-3 z-20 flex items-center gap-2 bg-surface border border-border rounded-full px-3 py-1.5 shadow-lg shadow-black/40">
            <Spinner size={14} className="text-primary" />
            <span className="text-xs font-bold text-gray-300">{t("common.loading", "Loading")}</span>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 z-20 bg-surface/90 backdrop-blur-md flex flex-col items-center justify-center animate-in fade-in p-6">
            <AlertCircle size={40} className="text-danger mb-3" />
            <span className="text-lg font-bold text-danger mb-1">{t("errors.failed_to_load", "Failed to load")}</span>
            <span className="text-sm text-gray-400 text-center max-w-md">{error}</span>
          </div>
        )}

        {/* Mobile: search + sort toolbar */}
        <div className="md:hidden flex flex-col gap-2 p-3 bg-background/60 border-b border-border">
          <TextFilter
            key={filterResetKey}
            keyName="fullName"
            value={getFilterValueOrDefault("fullName", "") as string}
            onChange={(val) => applyFilter("fullName", val)}
            placeholder={t("activity.filter_by_title", "Filter by title")}
            inputClassName="h-11 rounded-xl border-border text-sm"
          />
          <div className="flex items-center gap-2">
            {showLibraryFilter && (
              <LibraryFilter
                libraries={libraries}
                value={libraryIds}
                onChange={changeLibraryFilter}
                disabled={loading}
                hideIcon
                className={MOBILE_SELECT_CLASS}
              />
            )}
            <div className={MOBILE_SELECT_CLASS}>
              <Select<string>
                data={sortOptions.map((o) => ({ value: o.value }))}
                value={sortStatus.columnAccessor}
                onChange={(value) => {
                  setSortStatus((prev) => ({ ...prev, columnAccessor: value }));
                  setPage(1);
                }}
                labelFn={(value) => sortOptions.find((o) => o.value === value)?.label ?? value}
                widthPx={0}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setSortStatus((prev) => ({ ...prev, direction: prev.direction === "desc" ? "asc" : "desc" }));
                setPage(1);
              }}
              className="shrink-0 w-11 h-11 flex items-center justify-center rounded-xl bg-surface/80 border border-border text-accent hover:border-gray-500 transition-colors cursor-pointer"
              aria-label={sortStatus.direction === "desc" ? t("common.sort_descending", "Descending") : t("common.sort_ascending", "Ascending")}
            >
              {sortStatus.direction === "desc" ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
            </button>
          </div>
        </div>

        {/* Mobile: card list */}
        <div className="md:hidden flex-1 divide-y divide-border">
          {!loading && activityData.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              <MonitorPlay size={40} className="mx-auto mb-3 opacity-20" />
              <span className="font-medium">{t("empty.no_activity_found", "No activity found")}</span>
            </div>
          ) : (
            activityData.map(renderMobileRow)
          )}
        </div>

        <div className="hidden md:block overflow-x-auto custom-scrollbar flex-1">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="group/row bg-background/80 border-b border-border text-xs font-bold text-gray-500 uppercase tracking-wider select-none">
                {isAdmin && (
                  <th className="w-10 pl-4 pr-1 text-center">
                    <input
                      type="checkbox"
                      aria-label={t("common.select_page", "Select all on this page")}
                      checked={allPageSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = !allPageSelected && somePageSelected;
                      }}
                      onChange={() => toggleEntries(pageEntries)}
                      disabled={deleting || pageEntries.length === 0}
                      className={checkboxClass}
                    />
                  </th>
                )}
                <th className="p-3 w-12"></th>
                <SortableHeader
                  label={t("common.user", "User")}
                  accessor="userName"
                  currentSort={sortStatus}
                  onSort={handleSort}
                />
                <SortableHeader
                  label={t("common.ip_address", "IP Address")}
                  accessor="ipAddress"
                  currentSort={sortStatus}
                  onSort={handleSort}
                />
                <SortableHeader
                  label={t("common.title", "Title")}
                  accessor="fullName"
                  currentSort={sortStatus}
                  onSort={handleSort}
                />
                <SortableHeader
                  label={t("common.client", "Client")}
                  accessor="client"
                  currentSort={sortStatus}
                  onSort={handleSort}
                />
                <th className="p-3 cursor-default">{t("common.transcode", "Transcode")}</th>
                <SortableHeader
                  label={t("common.device", "Device")}
                  accessor="device"
                  currentSort={sortStatus}
                  onSort={handleSort}
                />
                <SortableHeader
                  label={t("common.date_created", "Date Created")}
                  accessor="dateCreated"
                  currentSort={sortStatus}
                  onSort={handleSort}
                />
                <SortableHeader
                  label={t("common.unit.plays", "Plays")}
                  accessor="playCount"
                  currentSort={sortStatus}
                  onSort={handleSort}
                  align="center"
                />
                <SortableHeader
                  label={t("activity.total_playback", "Total Playback")}
                  accessor="playDuration"
                  currentSort={sortStatus}
                  onSort={handleSort}
                  align="right"
                />
              </tr>

              {/* Filter Row */}
              <tr key={filterResetKey} className="bg-background/40 border-b border-border shadow-inner">
                {isAdmin && <th className="p-2"></th>}
                <th className="p-2 border-r border-border/50"></th>

                <th className="p-2 border-r border-border/50 font-normal relative group">
                  <TextFilter
                    keyName="userName"
                    value={getFilterValueOrDefault("userName", "") as string}
                    onChange={(val) => applyFilter("userName", val)}
                  />
                </th>

                <th className="p-2 border-r border-border/50 font-normal relative group">
                  <TextFilter
                    keyName="ipAddress"
                    value={getFilterValueOrDefault("ipAddress", "") as string}
                    onChange={(val) => applyFilter("ipAddress", val)}
                  />
                </th>

                <th className="p-2 border-r border-border/50 font-normal relative group">
                  <TextFilter
                    keyName="fullName"
                    value={getFilterValueOrDefault("fullName", "") as string}
                    onChange={(val) => applyFilter("fullName", val)}
                  />
                </th>

                <th className="p-2 border-r border-border/50 font-normal relative group">
                  <TextFilter
                    keyName="client"
                    value={getFilterValueOrDefault("client", "") as string}
                    onChange={(val) => applyFilter("client", val)}
                  />
                </th>

                <th className="p-2 border-r border-border/50">
                  <BooleanFilter
                    keyName="directPlay"
                    label={t("common.transcode", "Transcode")}
                    trueLabel={t("common.transcode", "Transcode")}
                    falseLabel={t("common.direct", "Direct")}
                    isInverted={true}
                    value={getFilterValueOrDefault("directPlay", null) as boolean | null}
                    onChange={(val) => applyFilter("directPlay", val)}
                  />
                </th>

                <th className="p-2 border-r border-border/50 font-normal relative group">
                  <TextFilter
                    keyName="device"
                    value={getFilterValueOrDefault("device", "") as string}
                    onChange={(val) => applyFilter("device", val)}
                  />
                </th>

                <th className="p-2 border-r border-border/50 font-normal relative group">
                  <DateFilter
                    keyName="dateCreated"
                    value={getFilterValueOrDefault("dateCreated", [null, null]) as DatesRangeValue}
                    onChange={(value) => applyFilter("dateCreated", value)}
                  />
                </th>
                <th className="p-2 border-r border-border/50">
                  <NumberFilter
                    keyName="playCount"
                    value={getFilterValueOrDefault("playCount", null) as number | NumberRangeValue | null}
                    onChange={(value) => applyFilter("playCount", value)}
                  />
                </th>
                <th className="p-2 border-r border-border/50">
                  <NumberFilter
                    keyName="playDuration"
                    filterType={NumberFilterType.RANGE}
                    value={getFilterValueOrDefault("playDuration", null) as number | NumberRangeValue | null}
                    onChange={(value) => applyFilter("playDuration", value)}
                  />
                </th>
              </tr>
            </thead>

            <tbody>
              {!loading && activityData.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 11 : 10} className="p-16 text-center text-gray-500">
                    <MonitorPlay size={48} className="mx-auto mb-4 opacity-20" />
                    <span className="font-medium text-lg">{t("empty.no_activity_found", "No activity found")}</span>
                  </td>
                </tr>
              ) : (
                activityData.map((activity) => (
                  <React.Fragment key={activity.id}>
                    {renderRow(activity)}
                    {expandedActivityIds.includes(activity.id ?? "") && activity.groupedResults
                      ? activity.groupedResults.map((subAct) => renderRow(subAct, true))
                      : null}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile: compact footer; the page number opens the full one */}
        <div className="md:hidden shrink-0 p-3 grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] gap-x-3 items-center bg-background/80 border-t border-border">
          <Button
            variant="outline"
            className="size-11 p-0"
            aria-label={t("common.prev", "Prev")}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
          <button
            type="button"
            onClick={() => setShowPager((prev) => !prev)}
            aria-expanded={showPager}
            className="min-w-0 min-h-11 text-xs tabular-nums cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-lg"
          >
            <span className="flex items-center justify-center gap-1 font-bold text-gray-200">
              {t("common.page_info", "Page {{page}} of {{totalPages}}", { page, totalPages })}
              <ChevronDown size={14} aria-hidden="true" className={`transition-transform ${showPager ? "rotate-180" : ""}`} />
            </span>
            <span className="block truncate text-gray-500">
              {t("activity.total_records", "Total Records:")} {pageCount}
            </span>
          </button>
          <Button
            variant="outline"
            className="size-11 p-0"
            aria-label={t("common.next", "Next")}
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
        </div>

        <Pagination
          className={showPager ? "shrink-0" : "shrink-0 hidden md:flex"}
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          jumpToPage
          pageSize={{
            value: recordsPerPage,
            options: pageCountOptions,
            onChange: (value) => {
              setRecordsPerPage(value);
              localStorage.setItem("jellystat_recordsPerPage", value.toString());
              setPage(1);
            },
          }}
          summary={
            <>
              {t("activity.total_records", "Total Records:")} <span className="text-white">{pageCount}</span>
            </>
          }
          labels={{
            first: t("common.first", "First"),
            prev: t("common.prev", "Prev"),
            next: t("common.next", "Next"),
            last: t("common.last", "Last"),
            pageOf: t("common.page_info", "Page {{page}} of {{totalPages}}", { page, totalPages }),
            pageSize: t("common.page_size", "Rows per page"),
            jumpToPage: t("common.jump_to_page", "Go to page"),
          }}
        />
      </div>

      {/* Stream Info Modal */}
      <StreamInfoModal
        activity={streamModalActivity}
        open={streamModalOpen}
        onClose={() => setStreamModalOpen(false)}
      />
    </div>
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
