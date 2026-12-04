// Filter choices on the statistics cards, kept in localStorage (PREF* keys are cleared on sign-out).
export const CODEC_LIBRARIES_KEY = "PREF_STATS_CODEC_LIBRARIES";
export const RESOLUTION_LIBRARIES_KEY = "PREF_STATS_RESOLUTION_LIBRARIES";
const TRENDS_KEY = "PREF_STATS_TRENDS";
const SIZE_TRENDS_KEY = "PREF_STATS_SIZE_TRENDS";

type TrendsPreferences = {
  metric?: string;
  granularity?: string;
  /** ISO dates; absent while the default rolling window is in use */
  from?: string;
  to?: string;
  hiddenSeries?: string[];
  /** Empty or absent means all users */
  userIds?: string[];
};

type SizeTrendsPreferences = {
  metric?: string;
  interval?: string;
  /** ISO dates; absent while the default rolling window is in use */
  from?: string;
  to?: string;
  hiddenSeries?: string[];
};

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage errors */
  }
}

export function readLibraryFilter(key: string): string[] {
  const parsed = read(key);
  return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
}

export function storeLibraryFilter(key: string, ids: string[]) {
  write(key, ids);
}

export function readTrendsPreferences(): TrendsPreferences {
  const parsed = read(TRENDS_KEY);
  return parsed && typeof parsed === "object" ? parsed : {};
}

export function storeTrendsPreferences(changes: TrendsPreferences) {
  write(TRENDS_KEY, { ...readTrendsPreferences(), ...changes });
}

export function readSizeTrendsPreferences(): SizeTrendsPreferences {
  const parsed = read(SIZE_TRENDS_KEY);
  return parsed && typeof parsed === "object" ? parsed : {};
}

export function storeSizeTrendsPreferences(changes: SizeTrendsPreferences) {
  write(SIZE_TRENDS_KEY, { ...readSizeTrendsPreferences(), ...changes });
}
