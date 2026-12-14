import type Activity from "@/lib/models/activity";

/** Which streams were transcoded. "other" is a transcode with no per-stream details. */
export type StreamKind = "direct" | "directStream" | "video" | "audio" | "both" | "other";

/**
 * The container was changed but neither video nor audio was re-encoded. Jellyfin reports this as "DirectStream",
 * and sometimes as "Transcode" with both streams marked as direct.
 */
export function isDirectStream(activity: Activity): boolean {
  const info = activity.transcodingInfo;
  if (info?.isVideoDirect === false || info?.isAudioDirect === false) {
    return false;
  }
  if (activity.playMethod === "DirectStream") {
    return true;
  }
  return activity.directPlay === false && info?.isVideoDirect === true && info.isAudioDirect === true;
}

export function getStreamKind(activity: Activity): StreamKind {
  if (isDirectStream(activity)) {
    return "directStream";
  }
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
