import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { useTranslation } from "react-i18next";
import { GridifyQueryBuilder } from "gridify-client";
import { AlertCircle, Image as ImageIcon, Info, Film, Activity as ActivityIcon, Settings } from "lucide-react";

import client from "@/lib/api";
import type { LibrariesWithStats } from "@/lib/models/librariesWithStats";
import LibraryTypeIcons from "@/lib/declarations/libraryIcons";

import LibraryOverView from "@/components/LibraryPage/LibraryOverviewTab";
import LibraryMedia from "@/components/LibraryPage/LibraryMediaTab";
import LibraryActivity from "@/components/LibraryPage/LibraryActivityTab";
import NotFound from "@/components/ErrorCards/NotFound";
import LibraryOptions from "@/components/LibraryPage/LibraryOptionsTab";
import permissionsManager from "@/lib/permissionsManager";
import Permissions from "@/lib/models/enums/Permissions";
import { Spinner, TabBar } from "@/components/ui";

export default function LibraryPage() {
  const router = useRouter();
  const { LibraryId } = router.query;
  const { t } = useTranslation("common");

  // --- STATE ---
  const [lib, setLib] = useState<LibrariesWithStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>(localStorage.getItem("PREF_LIBRARY_TAB") ?? "overview");
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const adminCheck = permissionsManager.hasPermission(Permissions.Administrator);
    setIsAdmin(adminCheck);
  }, []);

  const setAndStoreActiveTab = (tab: string) => {
    setActiveTab(tab);
    localStorage.setItem("PREF_LIBRARY_TAB", tab);
    // You can add additional logic here to store the active tab in local storage or elsewhere if needed
  };

  // --- DATA FETCHING ---
  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!LibraryId || Array.isArray(LibraryId)) return;
      setLoading(true);
      setError(null);
      try {
        // Load libraries and find the matching one
        const libsRes = await client.Api.getLibraries(new GridifyQueryBuilder().addOrderBy("name").build());
        const found = libsRes?.data?.find((l) => l.id === LibraryId) ?? null;
        if (!mounted) return;
        setLib(found);
      } catch (er: any) {
        console.error(er);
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
  }, [LibraryId]);

  if (!lib && !loading && !error) {
    return (
      <NotFound
        title={t("errors.library_not_found", "Library not found")}
        message={t("errors.library_with_id_id_could_not_be_found", "Library with id {{id}} could not be found", { id: LibraryId as string })}
      />
    );
  }
  const showOptionsTab = isAdmin && lib && (lib.archived === true || lib.hasArchivedItems === true);

  if (lib && !showOptionsTab && activeTab === "options") {
    setAndStoreActiveTab("overview");
  }

  const tabs = [
    { value: "overview", label: t("nav.overview", "Overview"), icon: Info },
    { value: "media", label: t("common.media", "Media"), icon: Film },
    { value: "activity", label: t("nav.activity", "Activity"), icon: ActivityIcon },
    ...(showOptionsTab ? [{ value: "options", label: t("common.tab_options", "Options"), icon: Settings }] : []),
  ];

  const LibraryIcon = LibraryTypeIcons[lib?.type ?? ""] ?? ImageIcon;

  return (
    <>
      <Head>
        <title>{lib?.name || t("common.loading", "Loading")} | Jellystat</title>
      </Head>

      <div className="w-full max-w-[1600px] mx-auto p-4 md:p-6 lg:p-8 animate-in fade-in duration-500 pb-20">
        {loading && (
          <div className="flex flex-col items-center justify-center h-64">
            <Spinner size={40} className="text-primary mb-4" />
          </div>
        )}

        {error && (
          <div className="p-6 rounded-2xl bg-danger/10 border border-danger/20 flex flex-col items-center justify-center text-center max-w-lg mx-auto mt-12">
            <AlertCircle size={40} className="text-danger mb-3" />
            <span className="text-xl font-bold text-white mb-2">{t("errors.error_loading_library", "Error loading library")}</span>
            <span className="text-sm text-gray-400">{error}</span>
          </div>
        )}

        {!loading && !error && lib && (
          <div className="flex flex-col gap-6">
            {/* Header Block */}
            <div className="bg-surface/60 backdrop-blur-xl border border-border rounded-3xl p-4 sm:p-6 shadow-xl shadow-black/20 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 relative overflow-hidden">
              {/* Ambient Glow */}
              <div className="absolute top-[-50%] left-[-10%] w-[40%] h-[200%] bg-accent/5 blur-[80px] pointer-events-none rounded-full"></div>

              {/* Icon Container */}
              <div className="relative w-24 h-24 rounded-2xl bg-background border border-border flex items-center justify-center shadow-inner shrink-0 group">
                <LibraryIcon size={48} className="text-gray-400 group-hover:text-accent transition-colors duration-300" />
              </div>

              {/* Title & Tabs Container */}
              <div className="flex flex-col flex-1 w-full items-center sm:items-start">
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight mb-6 text-center sm:text-left drop-shadow-lg break-words">
                  {lib.name ?? LibraryId}
                </h1>

                <TabBar
                  tabs={tabs}
                  value={activeTab}
                  onChange={setAndStoreActiveTab}
                  label={lib.name ?? String(LibraryId)}
                  size="sm"
                  className="w-full sm:w-auto"
                  barClassName="bg-background/50 backdrop-blur-none"
                />
              </div>
            </div>

            {/* Tab Panels Container */}
            <div className="relative w-full">
              <div className={activeTab === "overview" ? "block animate-in fade-in slide-in-from-bottom-2" : "hidden"}>
                <LibraryOverView library={lib} />
              </div>

              <div className={activeTab === "media" ? "block animate-in fade-in slide-in-from-bottom-2" : "hidden"}>
                <LibraryMedia library={lib} />
              </div>

              <div className={activeTab === "activity" ? "block animate-in fade-in slide-in-from-bottom-2" : "hidden"}>
                <LibraryActivity library={lib} />
              </div>

              <div className={activeTab === "options" ? "block animate-in fade-in slide-in-from-bottom-2" : "hidden"}>
                <LibraryOptions library={lib} />
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// Note: This page is client-side rendered only to support `next export`.
