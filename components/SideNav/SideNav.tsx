import Link from "next/link";
import { useRouter } from "next/router";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import {
  Activity,
  Film,
  Users,
  BarChart3,
  History,
  Settings,
  PlaySquare,
  LogOut,
  Menu,
  X,
  Server as ServerIcon,
  FileBarChart,
} from "lucide-react";

import permissionsManager from "@/lib/permissionsManager";
import Permissions from "@/lib/models/enums/Permissions";
import configManager, { SERVERS_CHANGED_EVENT } from "@/lib/configManager";
import { clearPreferences } from "@/lib/preferences";
import { Server } from "@/lib/models/server";
import { wsClient } from "@/lib/wsClient";
import WebSocketMessageTypes from "@/lib/models/enums/WebSocketMessageTypes";
import { WebsocketMessage } from "@/lib/models/WebsocketMessage";
import { Badge, Select, StatusIndicator } from "@/components/ui";
import { ThemeCycleButton, ThemeToggle } from "@/components/Settings/ThemeSwitcher";

export default function SideNav() {
  const router = useRouter();
  const currentPath = router.pathname;
  const { t } = useTranslation("common");

  // --- REAL-TIME STATE ---
  const [isAdmin, setIsAdmin] = useState(false);
  const [serverOptions, setServerOptions] = useState<{ value: string; label: string }[]>([]);
  const [selectedServer, setSelectedServer] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);

  // Close the mobile drawer whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [router.asPath]);

  // Close the drawer with the Escape key
  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  // Reset drawer state if the viewport grows to desktop size
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobileOpen(false);
      }
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    const loadServerOptions = () => {
      configManager
        .getConfig()
        .then((list: Server[]) => {
          const opts = list.map((s) => ({ value: s.id, label: `${s.type} - ${s.name}` }));
          setServerOptions(opts);
        })
        .catch((err) => console.error("Failed to load server options", err));
    };

    try {
      const adminCheck = permissionsManager.hasPermission(Permissions.Administrator);
      setIsAdmin(adminCheck);

      if (adminCheck) {
        loadServerOptions();
      }

      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("jellystat_serverId");
        if (stored) setSelectedServer(stored);
      }
    } catch (err) {
      setIsAdmin(false);
    }

    setIsConnected(wsClient.isConnected());

    const handleOpen = () => setIsConnected(true);
    const handleClose = () => {
      setIsConnected(false);
      setSessionCount(0);
    };
    // Same payload shape the Sessions page handles: an array, or a single object for one session
    const handleSessions = (msg: WebsocketMessage<unknown>) => {
      const payload = msg?.data;
      setSessionCount(!payload ? 0 : Array.isArray(payload) ? payload.length : 1);
    };
    const sessionsTag = WebSocketMessageTypes.Sessions.toString();

    wsClient.on("open", handleOpen);
    wsClient.on("close", handleClose);
    wsClient.on("error", handleClose);
    wsClient.on(sessionsTag, handleSessions);
    window.addEventListener(SERVERS_CHANGED_EVENT, loadServerOptions);

    return () => {
      window.removeEventListener(SERVERS_CHANGED_EVENT, loadServerOptions);
      wsClient.off("open", handleOpen);
      wsClient.off("close", handleClose);
      wsClient.off("error", handleClose);
      wsClient.off(sessionsTag, handleSessions);
    };
  }, []);

  // --- HANDLERS ---

  const handleServerChange = (value: string | null) => {
    const newServerId = value;
    try {
      if (newServerId) {
        localStorage.setItem("jellystat_serverId", newServerId);
        setSelectedServer(newServerId);
        wsClient.close();

        window.location.href = "/";
      }
    } catch (err) {
      console.warn("Failed to store selected server");
    }
  };

  const handleLogout = (e: React.MouseEvent) => {
    e.preventDefault();
    // Close the socket first: it was opened with this user's token and would otherwise stay open
    // (logout is a client-side navigation), keeping this user's live feed for whoever logs in next.
    wsClient.close();
    try {
      localStorage.removeItem("jellystat_token");
      localStorage.removeItem("jellystat_refreshToken");
      localStorage.removeItem("jellystat_serverId");
      clearPreferences();
      // Also drops the in-memory copy, which survives this client-side navigation.
      configManager.clearConfig();
      router.push("/login");
    } catch {
      console.warn("Failed to clear localStorage during logout, proceeding to login.");
      router.push("/login");
    }
  };

  // --- NAVIGATION ROUTES ---
  const navItems = [
    { name: t("nav.overview", "Overview"), path: "/", icon: Activity, isAdmin: false },
    { name: t("nav.live_sessions", "Live Sessions"), path: "/sessions", icon: PlaySquare, isAdmin: false },
    { name: t("common.libraries", "Libraries"), path: "/libraries", icon: Film, isAdmin: false },
    { name: t("nav.activity", "Activity"), path: "/activity", icon: History, isAdmin: false },
    { name: t("nav.statistics", "Statistics"), path: "/statistics", icon: BarChart3, isAdmin: false },
    { name: t("nav.reports", "Reports"), path: "/reports", icon: FileBarChart, isAdmin: true },
    { name: t("common.unit.users", "Users"), path: "/users", icon: Users, isAdmin: true },
    { name: t("nav.settings", "Settings"), path: "/settings", icon: Settings, isAdmin: false },
  ];

  const activeItems = navItems.filter((item) => !item.isAdmin || isAdmin);

  const brand = (
    <>
      <img src="/favicon.svg" alt="" className="w-10 h-10 mr-3 shrink-0" />
      <span className="text-2xl font-black tracking-tighter bg-clip-text text-transparent bg-linear-to-r from-fg-strong to-fg-muted">
        Jellystat
      </span>
    </>
  );

  return (
    <>
      {/* Mobile Top Bar (hidden on desktop) */}
      <header className="lg:hidden flex-none h-16 flex items-center justify-between gap-3 px-4 bg-surface/95 backdrop-blur-md border-b border-border z-30 pt-[env(safe-area-inset-top)] box-content">
        <Link href="/" className="flex items-center min-w-0">
          {brand}
        </Link>
        <div className="flex items-center gap-3">
          <ThemeCycleButton />
          <span
            className="flex items-center"
            title={isConnected ? t("status.online", "System Online") : t("status.offline", "System Offline")}
          >
            <StatusIndicator
              tone={isConnected ? "success" : "danger"}
              label={isConnected ? t("status.online", "System Online") : t("status.offline", "System Offline")}
            />
          </span>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={t("nav.open_menu", "Open menu")}
            aria-expanded={mobileOpen}
            aria-controls="jellystat-sidenav"
            className="w-11 h-11 -mr-1.5 flex items-center justify-center rounded-xl text-fg-secondary hover:text-fg-strong hover:bg-surface-hover active:scale-95 transition-all cursor-pointer"
          >
            <Menu size={24} />
          </button>
        </div>
      </header>

      {/* Mobile Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
        className={`lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          mobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />

      <aside
        id="jellystat-sidenav"
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:static lg:z-20 lg:w-64 lg:max-w-none lg:translate-x-0 h-dvh max-h-dvh bg-surface border-r border-border flex flex-col shrink-0 shadow-overlay transition-transform duration-300 ease-out lg:transition-none ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 lg:h-20 flex-none flex items-center justify-between px-6 border-b border-border bg-background/50 pt-[env(safe-area-inset-top)] box-content lg:pt-0 lg:box-border">
          <div className="flex items-center min-w-0">{brand}</div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t("nav.close_menu", "Close menu")}
            className="lg:hidden w-10 h-10 -mr-2 flex items-center justify-center rounded-xl text-fg-muted hover:text-fg-strong hover:bg-surface-hover cursor-pointer"
          >
            <X size={22} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 min-h-0 py-6 px-4 space-y-1.5 overflow-y-auto custom-scrollbar">
          {activeItems.map((item) => {
            const isActive = currentPath === item.path || (item.path !== "/" && currentPath.startsWith(item.path));
            const Icon = item.icon;

            return (
              <Link
                key={item.path}
                href={item.path}
                className={`w-full flex items-center px-4 py-3 rounded-xl transition-all duration-200 font-medium group ${
                  isActive
                    ? "bg-primary/10 text-primary-soft shadow-inner border border-primary/20"
                    : "text-fg-muted hover:text-fg hover:bg-surface-hover border border-transparent"
                }`}
              >
                <Icon
                  size={20}
                  className={`transition-transform duration-200 ${isActive ? "scale-110" : "group-hover:scale-110 opacity-70 group-hover:opacity-100"}`}
                />
                <span className="ml-3 tracking-wide">{item.name}</span>
                {item.path === "/sessions" && sessionCount > 0 && (
                  <Badge
                    tone="primary"
                    shape="pill"
                    className="ml-auto px-2 py-0.5 tabular-nums tracking-normal"
                    aria-label={t("sessions.active_streams", "Active Streams") + `: ${sessionCount}`}
                  >
                    {sessionCount}
                  </Badge>
                )}
              </Link>
            );
          })}

          {/* Logout Button */}
          <div className="pt-4 mt-4 border-t border-border/50">
            <button
              onClick={handleLogout}
              className="w-full flex items-center px-4 py-3 rounded-xl transition-all duration-200 font-medium text-fg-muted hover:text-danger hover:bg-danger/10 group cursor-pointer"
            >
              <LogOut size={20} className="opacity-70 group-hover:opacity-100 transition-opacity" />
              <span className="ml-3 tracking-wide">{t("nav.logout", "Logout")}</span>
            </button>
          </div>
        </nav>

        {/* Footer: Live Status & Server Switcher */}
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-border bg-background/30 flex-none flex flex-col gap-4">
          {/* Dynamic Status Indicator */}
          <div className="flex items-center gap-3">
            <StatusIndicator tone={isConnected ? "success" : "danger"} />
            <div className="flex flex-col text-left">
              <span className="text-sm font-bold text-fg">
                {isConnected ? t("status.online", "System Online") : t("status.offline", "System Offline")}
              </span>
              <span className={`text-xs font-mono tracking-wider ${isConnected ? "text-fg-subtle" : "text-danger/80"}`}>
                {isConnected ? t("status.connected", "WS CONNECTED") : t("status.disconnected", "DISCONNECTED")}
              </span>
            </div>
          </div>

          <ThemeToggle />

          {/* Admin Server Switcher */}
          {isAdmin && serverOptions.length > 0 && (
            <Select<string | null>
              data={serverOptions.map((opt) => ({ value: opt.value, Icon: ServerIcon }))}
              value={selectedServer}
              onChange={handleServerChange}
              labelFn={(val) =>
                serverOptions.find((opt) => opt.value === val)?.label ?? t("common.select_server", "Select a server")
              }
            />
          )}
        </div>
      </aside>
    </>
  );
}
