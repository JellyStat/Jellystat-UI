import "@/styles/globals.css";
import "@/types/global-extensions";
import type { AppProps } from "next/app";
import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { wsClient } from "@/lib/wsClient";
import client, { API_BASE } from "@/lib/api";
import SystemState from "@/lib/models/enums/systemState";
import SideNav from "@/components/SideNav/SideNav";
import { AlertTriangle } from "lucide-react";
import { Toaster } from "sonner";

import "@/lib/i18n";
import { applyDetectedLanguage } from "@/lib/i18n";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/ui";
import { useThemePreference } from "@/lib/theme";

const STARTUP_TIMEOUT_MS = 20_000;
const SLOW_HINT_MS = 5_000;

function App({ Component, pageProps }: AppProps) {
  const { t } = useTranslation("common");
  // Sonner takes the same three values ("system" follows the OS), so the toasts match the page.
  const [theme] = useThemePreference();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [slow, setSlow] = useState(false);
  const router = useRouter();
  const currentPath = router.asPath;

  // Where the app is trying to reach, shown while waiting and on failure.
  const apiUrl = API_BASE || (typeof window !== "undefined" ? window.location.origin : "");

  useEffect(() => {
    applyDetectedLanguage();
  }, []);

  const fetchSystem = async (isRetry = false) => {
    if (isRetry) setRetrying(true);
    else setLoading(true);

    setError(null);
    try {
      // An unreachable API can leave the request pending forever; give up so the error screen can offer Retry.
      const info = await Promise.race([
        client.System.getSystemInfo(),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(t("errors.no_response_from_url_after_20_seconds", "No response from {{url}} after 20 seconds.", { url: apiUrl }))),
            STARTUP_TIMEOUT_MS,
          ),
        ),
      ]);
      // Once the first admin exists, adding a server needs their login. Let /login through so they can
      // sign in; after login they land on "/" and get sent back to setup from there.
      if (info && info.state === SystemState.FirstUserCreated && router.pathname === "/login") {
        if (isRetry) setRetrying(false);
        else setLoading(false);
        return;
      }
      if (info && info.state !== SystemState.Configured) {
        try {
          router.push("/setup");
          setLoading(false);
          return;
        } catch {
          if (typeof window !== "undefined") window.location.href = "/setup";
          setLoading(false);
          return;
        }
      }

      // Initialize WebSocket
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("jellystat_token") : null;
        if (token) wsClient.init();
      } catch {
        /* ignore localStorage/ws init errors */
      }

      if (isRetry) setRetrying(false);
      else setLoading(false);
    } catch (err: any) {
      let msg = err?.message ?? String(err ?? t("errors.unknown_error", "Unknown error"));
      setError(msg);
      if (isRetry) setRetrying(false);
      else setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSystem();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.asPath]);

  const hideNav = currentPath.includes("/login") || currentPath.includes("/setup");
  const showLoading = loading || retrying;

  // After a few seconds of waiting, say what the app is waiting for.
  useEffect(() => {
    if (!showLoading) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), SLOW_HINT_MS);
    return () => clearTimeout(timer);
  }, [showLoading]);
  const showError = error;

  return (
    <>
      <Head>
        <title>Jellystat</title>
        <meta
          name="viewport"
          content="minimum-scale=1, initial-scale=1, width=device-width, user-scalable=no, viewport-fit=cover"
        />
        <link rel="shortcut icon" href="/favicon.svg" />
      </Head>

      <Toaster theme={theme} richColors position="top-right" mobileOffset={{ top: 72 }} />

      <div className="flex flex-col lg:flex-row h-dvh w-full bg-background font-sans text-fg selection:bg-primary/30 overflow-hidden">
        {/* Render Sidebar unless on Auth/Setup pages */}
        {!hideNav && <SideNav />}

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col relative min-w-0 min-h-0 bg-background overflow-hidden">
          {/* Ambient Background Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(800px,100%)] h-[300px] bg-primary/5 blur-[120px] pointer-events-none rounded-full z-0"></div>

          <div className="flex-1 overflow-y-auto custom-scrollbar relative z-10 w-full">
            {/* Loading State */}
            {showLoading && (
              <div className="h-full w-full flex flex-col items-center justify-center animate-in fade-in duration-500">
                <Spinner size={48} className="text-primary mb-4" />
                <p className="text-fg-muted font-medium tracking-wide">{t("app.connecting", "Connecting to Jellystat")}</p>
                {slow && (
                  <p className="mt-2 text-sm text-fg-subtle text-center px-4" role="status">
                    {t("app.connecting_slow", "Still waiting for {{url}}. Check that the Jellystat API is running.", {
                      url: apiUrl,
                    })}
                  </p>
                )}
              </div>
            )}

            {/* Error State */}
            {showError && (
              <div className="h-full w-full flex items-center justify-center p-4 sm:p-6 animate-in fade-in zoom-in-95 duration-300">
                <div className="bg-surface border border-danger/20 p-6 sm:p-8 md:p-10 rounded-3xl shadow-2xl shadow-danger/10 max-w-2xl w-full text-center relative overflow-hidden">
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-danger/10 blur-[80px] pointer-events-none rounded-full z-0"></div>

                  <div className="relative z-10">
                    <div className="mx-auto w-16 h-16 bg-danger/10 text-danger rounded-full flex items-center justify-center mb-6 border border-danger/20 shadow-inner">
                      <AlertTriangle size={32} />
                    </div>
                    <h2 className="text-2xl md:text-3xl font-bold text-fg-strong mb-3 tracking-tight">
                      {t("errors.connection_failed", "Connection Failed")}
                    </h2>
                    <p className="text-fg-muted text-sm mb-8">
                      {t(
                        "errors.the_application_was_unable_to_start_due",
                        "The application was unable to start due to an error contacting the API. Please ensure your backend is running.",
                      )}
                    </p>

                    <div className="bg-background border border-border rounded-xl p-5 mb-8 text-left overflow-auto max-h-64 shadow-inner">
                      <pre className="text-xs font-mono text-danger/90 whitespace-pre-wrap break-words">{error}</pre>
                    </div>

                    <button
                      onClick={() => void fetchSystem(true)}
                      disabled={retrying}
                      className="bg-danger-solid hover:bg-danger-solid-hover text-on-danger font-bold py-3 px-8 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center mx-auto shadow-lg shadow-danger/20 cursor-pointer active:scale-95"
                    >
                      {retrying ? <Spinner size={18} className="mr-2" /> : null}
                      {retrying ? t("app.retrying", "Retrying") : t("common.retry_connection", "Retry Connection")}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Component Injection */}
            {!showLoading && !showError && (
              <div
                className={
                  hideNav
                    ? "w-full h-full"
                    : "px-4 py-5 sm:p-6 md:p-10 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-w-[1600px] mx-auto w-full"
                }
              >
                <Component {...pageProps} />
              </div>
            )}
          </div>
        </main>
      </div>
    </>
  );
}

export default App;
