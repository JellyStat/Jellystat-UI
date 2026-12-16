import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import {
  Settings,
  Library,
  ArrowLeftRight,
  Terminal,
  Server,
  Plug,
  Archive,
  Info,
  RefreshCw,
  Check,
  AlertCircle,
  Clock,
  BookOpen,
  ExternalLink,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import ActivityMigrationPage from "@/components/Settings/ActivityMigration/ActivityMigration";
import TasksPage from "@/components/Settings/Tasks/Tasks";
import LibrarySettingsPage from "@/components/Settings/Library/LibrarySettings";
import ServerSettingsPage from "@/components/Settings/Servers/ServerSettings";
import UsersSettingsPage from "@/components/Settings/Users/UsersSettings";
import BackupsPage from "@/components/Settings/Backups/BackupsPage";
import ApiKeysPage from "@/components/Settings/ApiKeys/ApiKeysPage";
import WebhooksPage from "@/components/Settings/Webhooks/WebhooksPage";
import LanguageSwitcher from "@/components/Settings/LanguageSwitcher";
import ThemeSwitcher from "@/components/Settings/ThemeSwitcher";
import { getHourFormat, setHourFormat, type HourFormat } from "@/lib/dateFormat";
import { VersionInfo } from "@/lib/models/VersionInfo";
import versionManager from "@/lib/versionManager";
import client from "@/lib/api";
import permissionsManager from "@/lib/permissionsManager";
import Permissions from "@/lib/models/enums/Permissions";
import { Select, TabBar } from "@/components/ui";

const hourFormatOptions: HourFormat[] = ["auto", "12", "24"];

// Tabs that were merged into another tab, mapped to the tab that now holds them
const legacyTabs: Record<string, string> = {
  users: "servers",
  apikeys: "integrations",
  webhooks: "integrations",
};

const getStoredTab = () => {
  const stored = localStorage.getItem("PREF_SETTINGS_TAB") ?? "settings";
  return legacyTabs[stored] ?? stored;
};

export default function SettingsPage() {
  const { t } = useTranslation("common");
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [isUpdatingUI, setIsUpdatingUI] = useState(false);
  const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
  const [updateCheckFailed, setUpdateCheckFailed] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(getStoredTab);
  const [isAdmin, setIsAdmin] = useState(false);
  const [hourFormat, setHourFormatState] = useState<HourFormat>(getHourFormat());

  useEffect(() => {
    const adminCheck = permissionsManager.hasPermission(Permissions.Administrator);
    setIsAdmin(adminCheck);
    if (!adminCheck && activeTab !== "settings") {
      setAndStoreActiveTab("settings");
    }
  }, []);

  const fetchVersionInfo = useCallback(async () => {
    try {
      const data = await versionManager.getInfo(true);
      setVersionInfo(data ?? null);
    } catch (err: any) {
      console.error(err);
    }
  }, [t]);

  useEffect(() => {
    fetchVersionInfo();
  }, [fetchVersionInfo]);

  const setAndStoreActiveTab = (tab: string) => {
    setActiveTab(tab);
    localStorage.setItem("PREF_SETTINGS_TAB", tab);
    // You can add additional logic here to store the active tab in local storage or elsewhere if needed
  };

  const tabs = [
    { value: "settings", label: t("settings.tab_general", "General"), icon: Settings, IsAdmin: false },
    { value: "servers", label: t("settings.tab_servers_users", "Servers & Users"), icon: Server, IsAdmin: true },
    { value: "integrations", label: t("settings.tab_integrations", "Integrations"), icon: Plug, IsAdmin: true },
    { value: "librarySettings", label: t("common.library", "Library"), icon: Library, IsAdmin: true },
    { value: "migrations", label: t("common.activity_migration", "Activity Migration"), icon: ArrowLeftRight, IsAdmin: true },
    { value: "backups", label: t("common.backups", "Backups"), icon: Archive, IsAdmin: true },
    { value: "tasks", label: t("common.background_tasks", "Background Tasks"), icon: Terminal, IsAdmin: true },
  ];

  const aboutLinks = [
    { label: t("settings.about_github", "GitHub"), url: "https://github.com/JellyStat/Jellystat" },
    { label: t("settings.about_github_ui", "UI Repository"), url: "https://github.com/JellyStat/Jellystat-UI" },
    { label: t("settings.about_github_api", "API Repository"), url: "https://github.com/JellyStat/JellyStat-API-Core" },
  ];

  const updateUI = useCallback(async () => {
    try {
      setIsUpdatingUI(true);
      await client.Api.updateUI();
      await fetchVersionInfo();
      //reload page
      window.location.reload();
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsUpdatingUI(false);
    }
  }, [fetchVersionInfo]);

  const checkForUpdates = useCallback(async () => {
    setIsCheckingUpdates(true);
    setUpdateCheckFailed(false);
    try {
      setVersionInfo(await versionManager.checkForUpdates());
    } catch (err: any) {
      console.error(err);
      setUpdateCheckFailed(true);
    } finally {
      setIsCheckingUpdates(false);
    }
  }, []);

  // All labels share one grid cell so the pill keeps the width of the longest one as its state changes
  const statusPillLabel = (active: "latest" | "checking" | "retry") => (
    <span className="grid">
      {(
        [
          ["latest", t("settings.latest", "Latest")],
          ["checking", t("settings.checking_updates", "Checking…")],
          ["retry", t("common.retry", "Retry")],
        ] as const
      ).map(([key, label]) => (
        <span key={key} aria-hidden={key !== active} className={`[grid-area:1/1] ${key === active ? "" : "invisible"}`}>
          {label}
        </span>
      ))}
    </span>
  );

  // The "Latest" pill doubles as the manual update check for admins
  const latestBadge = () => {
    const pillClass = "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold shadow-inner whitespace-nowrap";

    if (!isAdmin) {
      return (
        <span className={`${pillClass} border-success/20 bg-success/10 text-success`}>
          <Check size={16} />
          {t("settings.latest", "Latest")}
        </span>
      );
    }

    if (isCheckingUpdates) {
      return (
        <span role="status" className={`${pillClass} border-accent/40 bg-accent/10 text-accent`}>
          <RefreshCw size={16} className="animate-spin" />
          {statusPillLabel("checking")}
        </span>
      );
    }

    if (updateCheckFailed) {
      return (
        <button
          type="button"
          onClick={checkForUpdates}
          title={t("settings.update_check_failed", "Couldn't reach the update server. Try again later.")}
          className={`${pillClass} cursor-pointer border-danger/35 bg-danger/10 text-danger transition-colors hover:bg-danger/20 active:scale-95`}
        >
          <RefreshCw size={16} />
          {statusPillLabel("retry")}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={checkForUpdates}
        title={t("settings.check_for_updates", "Check for updates")}
        aria-label={`${t("settings.latest", "Latest")}. ${t("settings.check_for_updates", "Check for updates")}`}
        className={`${pillClass} cursor-pointer border-success/20 bg-success/10 text-success transition-colors hover:border-success/60 hover:bg-success/20 active:scale-95`}
      >
        <RefreshCw size={16} />
        {statusPillLabel("latest")}
      </button>
    );
  };

  return (
    <>
      <Head>
        <title>{t("nav.settings", "Settings")} | Jellystat</title>
      </Head>

      <div className="w-full min-h-screen">
        {/* Top Navigation Bar */}
        <div className="max-w-[1600px] mx-auto sm:px-6 sm:pt-6 animate-in slide-in-from-top-4 duration-500">
          {/* min-w-full fills the row when the pills fit; they scroll when they don't. */}
          <TabBar
            tabs={tabs.filter((tab) => !tab.IsAdmin || isAdmin)}
            value={activeTab}
            onChange={setAndStoreActiveTab}
            label={t("nav.settings", "Settings")}
            className="pb-2 sm:pb-4"
            barClassName="min-w-full justify-between"
          />
        </div>

        {/* Active Tab Panel */}
        <div className="w-full transition-opacity duration-300">
          {activeTab === "settings" && (
            <div className="max-w-[1600px] mx-auto py-4 sm:p-6 animate-in fade-in duration-500 flex flex-col gap-3">
              <div className="mb-6">
                <div className="flex items-center gap-3 mb-6">
                  <Settings size={24} className="text-accent" />
                  <h3 className="text-xl font-bold text-fg-strong tracking-tight">
                    {t("settings.general_title", "General Settings")}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-surface-hover/50 rounded-2xl border border-border">
                  <div>
                    <h4 className="text-sm font-bold text-fg">{t("common.language", "Language")}</h4>
                    <p className="text-xs text-fg-subtle mt-1">
                      {t("settings.language_desc", "Select your preferred language")}
                    </p>
                  </div>
                  <LanguageSwitcher />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 mt-3 bg-surface-hover/50 rounded-2xl border border-border">
                  <div>
                    <h4 className="text-sm font-bold text-fg">{t("settings.hour_format", "Time Format")}</h4>
                    <p className="text-xs text-fg-subtle mt-1">
                      {t("settings.hour_format_desc", "Show times on a 12-hour or 24-hour clock")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-fg-muted" />
                    <Select<HourFormat>
                      data={hourFormatOptions.map((value) => ({ value }))}
                      value={hourFormat}
                      onChange={(value) => {
                        setHourFormat(value);
                        setHourFormatState(value);
                      }}
                      labelFn={(value) =>
                        value === "12"
                          ? t("settings.hour_format_12", "12-hour")
                          : value === "24"
                            ? t("settings.hour_format_24", "24-hour")
                            : t("settings.hour_format_auto", "Match language")
                      }
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 mt-3 bg-surface-hover/50 rounded-2xl border border-border">
                  <div>
                    <h4 className="text-sm font-bold text-fg">{t("settings.theme", "Theme")}</h4>
                  </div>
                  <ThemeSwitcher />
                </div>
              </div>

              <div>
                <div className="flex items-center gap-3 mb-6">
                  <Info size={24} className="text-accent" />
                  <h3 className="text-xl font-bold text-fg-strong tracking-tight">
                    {t("settings.version_title", "Version Info")}
                  </h3>
                </div>
                <div className="overflow-x-auto rounded-2xl border border-border bg-surface-hover/50">
                  <table className="w-full table-fixed text-left">
                    <colgroup>
                      <col />
                      <col className="w-24 sm:w-30" />
                      <col className="w-36 sm:w-40" />
                    </colgroup>
                    <tbody className="divide-y divide-border">
                      <tr>
                        <td className="p-3 sm:p-4 text-sm font-bold text-fg">{t("settings.api", "API")}</td>
                        <td className="p-3 sm:p-4 text-sm text-fg">{versionInfo?.apiVersion ?? "-"}</td>
                        <td className="whitespace-nowrap p-3 sm:p-4">
                          {!versionInfo ? (
                            <span className="text-sm text-fg-subtle">-</span>
                          ) : versionInfo.apiHasUpdate && !isCheckingUpdates ? (
                            <span
                              title={t("settings.api_update_available", "Update available: pull the latest Docker image to update")}
                              className="inline-flex items-center gap-2 rounded-xl border border-warning bg-warning/10 px-4 py-2 text-sm font-bold text-warning shadow-inner"
                            >
                              <AlertCircle size={16} />
                              {versionInfo?.latestApiVersion}
                            </span>
                          ) : (
                            latestBadge()
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 sm:p-4 text-sm font-bold text-fg">{t("settings.ui_tag", "UI Tag")}</td>
                        <td className="p-3 sm:p-4 text-sm text-fg">{versionInfo?.currentUiTag ?? "-"}</td>
                        <td className="whitespace-nowrap p-3 sm:p-4">
                          {!versionInfo ? (
                            <span className="text-sm text-fg-subtle">-</span>
                          ) : versionInfo.uiHasUpdate && !isCheckingUpdates ? (
                            <button
                              onClick={updateUI}
                              disabled={isUpdatingUI || !isAdmin}
                              title={t("settings.update_available", "Update Available")}
                              className="flex items-center gap-2 text-warning bg-warning/10 hover:bg-warning/20 border border-warning hover:border-warning transition-colors px-4 py-2 rounded-xl text-sm font-bold shadow-inner disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <RefreshCw
                                size={16}
                                className={isUpdatingUI ? "animate-spin text-warning" : "text-warning"}
                              />
                              {versionInfo?.latestUiTag}
                            </button>
                          ) : (
                            latestBadge()
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p aria-live="polite" className="mt-3 text-right text-sm text-danger empty:hidden">
                  {updateCheckFailed && t("settings.update_check_failed", "Couldn't reach the update server. Try again later.")}
                </p>
              </div>

              <div className="mt-6">
                <div className="flex items-center gap-3 mb-6">
                  <BookOpen size={24} className="text-accent" />
                  <h3 className="text-xl font-bold text-fg-strong tracking-tight">
                    {t("settings.about_title", "About")}
                  </h3>
                </div>
                <div className="rounded-2xl border border-border bg-surface-hover/50 divide-y divide-border">
                  {aboutLinks.map((link) => (
                    <div key={link.url} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 p-3 sm:p-4">
                      <span className="text-sm font-bold text-fg">{link.label}</span>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-w-0 items-center gap-2 break-all text-sm text-accent hover:underline"
                      >
                        {link.url}
                        <ExternalLink size={14} className="shrink-0" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "servers" && (
            <>
              <ServerSettingsPage />
              <div className="max-w-[1600px] mx-auto sm:px-6">
                <hr className="border-border/50" />
              </div>
              <UsersSettingsPage />
            </>
          )}
          {activeTab === "integrations" && (
            <>
              <ApiKeysPage />
              <div className="max-w-[1600px] mx-auto sm:px-6">
                <hr className="border-border/50" />
              </div>
              <WebhooksPage />
            </>
          )}
          {activeTab === "librarySettings" && <LibrarySettingsPage />}
          {activeTab === "migrations" && <ActivityMigrationPage />}
          {activeTab === "backups" && <BackupsPage />}
          {activeTab === "tasks" && <TasksPage />}
        </div>
      </div>
    </>
  );
}
