import { useEffect, useState } from "react";

// What the user picked. "system" follows the OS; the page itself is only ever dark or light.
export type ThemePreference = "dark" | "light" | "system";

export const THEME_OPTIONS: ThemePreference[] = ["dark", "light", "system"];

export const THEME_STORAGE_KEY = "PREF_THEME";

// Fired on window when the preference changes, so every switcher on screen stays in step.
export const THEME_CHANGED_EVENT = "jellystat:theme-changed";

export function getTheme(): ThemePreference {
  if (typeof window === "undefined") return "dark";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "system" ? stored : "dark";
  } catch {
    return "dark";
  }
}

export function setTheme(theme: ThemePreference) {
  if (typeof window === "undefined") return;
  try {
    if (theme === "dark") window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore storage errors */
  }
  window.dispatchEvent(new Event(THEME_CHANGED_EVENT));
}

// Inlined in <head> by pages/_document so the page is drawn in the right theme from the first frame. It sets
// data-theme="dark" | "light" on <html>, and sets it again when the preference changes (setTheme's event) or,
// for "system", when the OS switches between light and dark.
export const THEME_INIT_SCRIPT = `(function () {
  var mq = window.matchMedia("(prefers-color-scheme: light)");
  function apply() {
    var pref;
    try { pref = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); } catch (e) {}
    var theme = pref === "light" || (pref === "system" && mq.matches) ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
  }
  apply();
  mq.addEventListener("change", apply);
  window.addEventListener(${JSON.stringify(THEME_CHANGED_EVENT)}, apply);
})();`;

export function useThemePreference(): [ThemePreference, (theme: ThemePreference) => void] {
  const [theme, setThemeState] = useState<ThemePreference>("dark");

  useEffect(() => {
    const sync = () => setThemeState(getTheme());
    sync();
    window.addEventListener(THEME_CHANGED_EVENT, sync);
    return () => window.removeEventListener(THEME_CHANGED_EVENT, sync);
  }, []);

  return [theme, setTheme];
}
