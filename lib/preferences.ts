/** Removes every stored user preference (PREF* keys) from localStorage. */
export function clearPreferences() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("PREF")) localStorage.removeItem(key);
  }
}
