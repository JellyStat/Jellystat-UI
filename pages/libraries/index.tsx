import { useEffect, useState } from "react";
import Head from "next/head";
import { useTranslation } from "react-i18next";
import { Database, AlertCircle } from "lucide-react";

import client from "@/lib/api";
import type { LibrariesWithStats } from "@/lib/models/librariesWithStats";
import LibraryCard from "@/components/LibraryCard/LibraryCard";
import { GridifyQueryBuilder } from "gridify-client";
import { PageHeader, Spinner } from "@/components/ui";

export default function LibrariesPage() {
  const { t } = useTranslation("common");
  const [libs, setLibs] = useState<LibrariesWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const query = new GridifyQueryBuilder().addOrderBy("name").build();
        const res = await client.Api.getLibraries(query);
        if (!mounted) return;
        setLibs(res?.data ?? []);
      } catch (er: any) {
        console.error("Failed to load libraries", er);
        if (!mounted) return;
        setError(er?.message ?? String(er));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <>
      <Head>
        <title>{t("common.libraries", "Libraries")} | Jellystat</title>
      </Head>

      <div className="space-y-8 animate-in fade-in duration-500 max-w-[1600px] mx-auto pb-12">
        {/* Header */}
        <PageHeader
          iconTone="accent"
          icon={<Database size={28} />}
          title={t("common.libraries", "Libraries")}
          description={t("libraries.libraries_desc", "Manage, track, and analyze your media collections")}
        />

        {/* Loading State */}
        {loading && (
          <div className="w-full py-32 flex flex-col items-center justify-center">
            <Spinner size={48} className="text-primary mb-4" />
            <span className="text-fg-muted font-medium tracking-wide">{t("common.loading", "Loading")}</span>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="p-5 rounded-2xl bg-danger/10 border border-danger/20 flex items-start gap-4 shadow-xl shadow-danger/5">
            <AlertCircle size={24} className="text-danger shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <h3 className="text-lg font-bold text-danger mb-1">
                {t("errors.failed_to_load_libraries", "Failed to load libraries")}
              </h3>
              <p className="text-sm text-danger/80 font-medium">{error}</p>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && libs.length === 0 && (
          <div className="w-full py-24 bg-surface/30 border-2 border-dashed border-border rounded-3xl flex flex-col items-center justify-center text-fg-subtle">
            <Database size={48} className="mb-4 opacity-20" />
            <span className="font-bold text-lg tracking-wide text-fg-muted">
              {t("empty.no_libraries_found", "No libraries found")}
            </span>
            <span className="text-sm mt-1 text-center max-w-sm">
              {t("empty.make_sure_your_server_is_connected_and", "Make sure your server is connected and synced.")}
            </span>
          </div>
        )}

        {/* Library Grid */}
        {!loading && !error && libs.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2  2xl:grid-cols-3 gap-6 xl:gap-8">
            {libs.map((l) => (
              <LibraryCard key={`${l.serverId}-${l.id}`} lib={l} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
