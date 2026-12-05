import { useCallback, useEffect, useRef, useState } from "react";
import client from "@/lib/api";
import { DashboardLayout, normalizeLayout } from "./layout";

// localStorage copy for a fast first paint (PREF* keys are cleared on sign-out); the API copy follows the user
// to other browsers and wins once it arrives.
const LOCAL_KEY = "PREF_DASHBOARD_LAYOUT";
const REMOTE_KEY = "jellystat-ui/dashboard-layout";

function readLocal(): unknown {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "null");
  } catch {
    return null;
  }
}

function writeLocal(layout: DashboardLayout | null) {
  try {
    if (layout) localStorage.setItem(LOCAL_KEY, JSON.stringify(layout));
    else localStorage.removeItem(LOCAL_KEY);
  } catch {
    /* ignore storage errors */
  }
}

/**
 * The saved overview layout for the widgets in defaults. layout is null until the local copy has been read,
 * so the page doesn't flash the default layout first.
 */
export function useDashboardLayout(defaults: DashboardLayout) {
  const [layout, setLayout] = useState<DashboardLayout | null>(null);
  // Set once the user saves or resets, so a slow load from the API can't overwrite their change
  const changedRef = useRef(false);

  useEffect(() => {
    setLayout(normalizeLayout(readLocal(), defaults));

    let cancelled = false;
    client.UserData.get<unknown>(REMOTE_KEY)
      .then((remote) => {
        if (cancelled || changedRef.current || remote === null) return;
        const normalized = normalizeLayout(remote, defaults);
        writeLocal(normalized);
        setLayout(normalized);
      })
      .catch((err) => console.error("Failed to load the dashboard layout", err));

    return () => {
      cancelled = true;
    };
  }, [defaults]);

  const save = useCallback((next: DashboardLayout) => {
    changedRef.current = true;
    setLayout(next);
    writeLocal(next);
    client.UserData.put(REMOTE_KEY, next).catch((err) => console.error("Failed to save the dashboard layout", err));
  }, []);

  const reset = useCallback(() => {
    changedRef.current = true;
    setLayout(defaults);
    writeLocal(null);
    client.UserData.delete(REMOTE_KEY).catch((err) => console.error("Failed to reset the dashboard layout", err));
  }, [defaults]);

  return { layout, save, reset };
}
