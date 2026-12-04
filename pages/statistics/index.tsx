import Head from "next/head";
import { useTranslation } from "react-i18next";
import { BarChart3 } from "lucide-react";
import WatchTrendsCard from "@/components/StatsCard/WatchTrendsCard";
import LibrarySizeTrendsCard from "@/components/StatsCard/LibrarySizeTrendsCard";
import CodecStatsCard from "@/components/StatsCard/CodecStatsCard";
import ResolutionStatsCard from "@/components/StatsCard/ResolutionStatsCard";
import { PageHeader } from "@/components/ui";
import { GridifyQueryBuilder, ConditionalOperator as op } from "gridify-client";

export default function StatisticsPage() {
  const { t } = useTranslation("common");

  return (
    <>
      <Head>
        <title>{t("nav.statistics", "Statistics")} | Jellystat</title>
      </Head>

      <div className="space-y-8 animate-in fade-in duration-500 max-w-[1600px] mx-auto pb-12">
        <PageHeader
          icon={<BarChart3 size={28} />}
          title={t("nav.statistics", "Statistics")}
          description={t("statistics.playback_trends", "Global playback trends")}
        />

        <div className="flex flex-col gap-6">
          <WatchTrendsCard />
          <LibrarySizeTrendsCard />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            <CodecStatsCard
              gridify={new GridifyQueryBuilder().addCondition("archived", op.Equal, false).build()}
              showLibraryFilter
            />
            <ResolutionStatsCard
              gridify={new GridifyQueryBuilder().addCondition("archived", op.Equal, false).build()}
              showLibraryFilter
            />
          </div>
        </div>
      </div>
    </>
  );
}
