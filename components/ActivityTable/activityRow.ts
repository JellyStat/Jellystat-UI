import type Activity from "@/lib/models/activity";

/** Which streams were transcoded. "other" is a transcode with no per-stream details. */
export type StreamKind = "direct" | "video" | "audio" | "both" | "other";

export function getStreamKind(activity: Activity): StreamKind {
  const info = activity.transcodingInfo;
  if (!info) return activity.directPlay === false ? "other" : "direct";
  const video = info.isVideoDirect === false;
  const audio = info.isAudioDirect === false;
  if (video && audio) return "both";
  if (video) return "video";
  if (audio) return "audio";
  return "other";
}

/** Splits the API's "Series : S01E02 - Episode" full name into two lines. Subtitle is null for anything without a series. */
export function getRowTitle(activity: Activity): { title: string; subtitle: string | null } {
  const full = activity.fullName || activity.name || "";
  const series = activity.seriesName;
  if (!series) return { title: full, subtitle: null };
  const prefix = `${series} : `;
  return { title: series, subtitle: full.startsWith(prefix) ? full.slice(prefix.length) : activity.name || null };
}
