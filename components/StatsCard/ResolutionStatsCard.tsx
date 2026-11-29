import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, PieChartIcon } from "lucide-react";

import client from "@/lib/api";
import NoData from "@/components/ErrorCards/NoData";
import { CountModel } from "@/lib/models/countModel";
import { PieChart, Spinner } from "@/components/ui";
import ErrorCard from "../ErrorCards/ErrorCard";
import { IGridifyQuery } from "gridify-client";
import { CountModelWithSize } from "@/lib/models/countModelWithSize";
import StatSizeListCard from "./StatSizeList";
import StatsLibraryFilter, { applyLibraryFilter } from "./StatsLibraryFilter";
import { RESOLUTION_LIBRARIES_KEY, readLibraryFilter } from "@/lib/statsPreferences";
import LibraryTypes from "@/lib/models/enums/LibraryTypes";

type Props = {
  gridify?: IGridifyQuery;
  /** Show a button in the header for limiting the stats to chosen libraries. */
  showLibraryFilter?: boolean;
};

// Music libraries have no video resolutions, so they're left out of the filter list
const EXCLUDED_LIBRARY_TYPES = [LibraryTypes.Music];

export default function ResolutionStatsCard({ gridify, showLibraryFilter = false }: Props) {
  const { t } = useTranslation("common");

  const [stats, setStats] = useState<CountModelWithSize[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Library filter (empty = all libraries)
  const [libraryIds, setLibraryIds] = useState<string[]>(() =>
    showLibraryFilter ? readLibraryFilter(RESOLUTION_LIBRARIES_KEY) : []
  );

  const fetchPage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await client.Stats.getResolutionStats(applyLibraryFilter(gridify, libraryIds));
      const filteredData = data.filter((item) => item.name !== null && item.name !== undefined);
      for (let i = 0; i < filteredData.length; i++) {
        if (filteredData[i].name === "") {
          filteredData[i].name = t("common.unknown", "Unknown");
        }
      }
      const sortedData = filteredData.sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
      setStats(sortedData);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      console.error(err);
      setError(err?.message ?? String(err));
    } finally {
      setLoading(false);
    }
  }, [libraryIds]);

  useEffect(() => {
    fetchPage();
  }, [fetchPage]);
  const content = (() => {
    if (!loading && !error && stats.length === 0) {
      return (
        <NoData
          Icon={PieChartIcon}
          title={t("empty.no_data", "No Data")}
          message={t("empty.there_is_no_playback_history_for_the", "There is no playback history.")}
        />
      );
    }

    return (
      <div className="bg-surface/40 border border-border rounded-3xl shadow-xl shadow-black/20 overflow-hidden flex flex-col h-full p-6 sm:p-8 ">
        {loading ? (
          <div className="w-full h-[400px] flex flex-col items-center justify-center">
            <Spinner size={40} className="text-primary mb-4" />
            <span className="text-gray-400 font-medium tracking-wide">{t("common.loading", "Loading")}</span>
          </div>
        ) : error ? (
          <ErrorCard message={error} />
        ) : (
          <div>
            <PieChart data={stats} />
            <StatSizeListCard data={stats} />
          </div>
        )}
      </div>
    );
  })();

  return (
    <>
      <div className="flex flex-col w-full h-full animate-in fade-in duration-500">
        {/* Header & Controls */}
        <div className="flex justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <PieChartIcon size={28} className="text-primary" />
            <h2 className="text-2xl font-bold text-white tracking-tight">
              {t("stats.resolution_stats", "Resolution Statistics")}
            </h2>
          </div>
          {showLibraryFilter && (
            <StatsLibraryFilter
              value={libraryIds}
              onChange={setLibraryIds}
              storageKey={RESOLUTION_LIBRARIES_KEY}
              excludeTypes={EXCLUDED_LIBRARY_TYPES}
            />
          )}
        </div>

        {/* Main Grid */}
        {content}
      </div>
    </>
  );
}
