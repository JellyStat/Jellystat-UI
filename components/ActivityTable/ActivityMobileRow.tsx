import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { CheckCircle2, ChevronDown, Cpu } from "lucide-react";

import type Activity from "@/lib/models/activity";
import ItemTypes from "@/lib/models/enums/ItemTypes";
import { formatDateTime } from "@/lib/dateFormat";
import { buttonClass, cn } from "@/components/ui";
import { splitDuration } from "../ActivityTimeline/helpers";
import { IpLookupModal } from "./IpLookUpModal";
import { getRowTitle, getStreamKind, type StreamKind } from "./activityRow";
import { isRemoteIp } from "./isRemoteIp";

type Props = {
  activity: Activity;
  open: boolean;
  onToggle: () => void;
  onStreamInfo: (activity: Activity) => void;
  /** Select mode: tapping the row ticks its checkbox instead of opening it. */
  selecting: boolean;
  checkbox: ReactNode;
  /** In select mode, lists a ticked group's plays so single plays can be unticked. */
  showPlayCheckboxes: boolean;
  renderPlayCheckbox: (play: Activity) => ReactNode;
};

// Same columns on every row, and every line is truncated, so closed rows all have the same height.
const rowClass =
  "w-full h-[88px] px-3.5 grid grid-cols-[3.25rem_minmax(0,1fr)_6rem] gap-x-3 items-center text-left text-xs cursor-pointer";
const focusClass = "focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary";
const playRowClass = "w-full h-11 grid gap-x-3 items-center text-left border-t border-border";
const actionClass = buttonClass({ variant: "outline", size: "sm" }, "min-h-11 px-2 text-center");

export function ActivityMobileRow({
  activity,
  open,
  onToggle,
  onStreamInfo,
  selecting,
  checkbox,
  showPlayCheckboxes,
  renderPlayCheckbox,
}: Props) {
  const { t } = useTranslation("common");

  const kind = getStreamKind(activity);
  const { title, subtitle } = getRowTitle(activity);
  const plays = activity.playCount || 0;
  const playsLabel = t("activity.n_plays", "{{count}} plays", { defaultValue_one: "{{count}} play", count: plays });
  const group = activity.groupedResults && activity.groupedResults.length > 1 ? activity.groupedResults : null;

  const chipLabel: Record<StreamKind, string> = {
    direct: t("common.direct", "Direct"),
    directStream: t("stream.direct_stream", "Direct Stream"),
    video: t("common.video", "Video"),
    audio: t("common.audio", "Audio"),
    both: t("activity.video_and_audio", "V + A"),
    other: t("activity.transcode_short", "Trans."),
  };

  const streams = [
    ...(kind === "video" || kind === "both" ? [t("common.video", "Video")] : []),
    ...(kind === "audio" || kind === "both" ? [t("common.audio", "Audio")] : []),
  ].join(", ");
  const transcode = t("common.transcode", "Transcode");
  const streamLabel =
    kind === "direct" || kind === "directStream" ? chipLabel[kind] : streams ? `${transcode}: ${streams}` : transcode;

  const typeLabel =
    activity.item?.type === ItemTypes.Movie
      ? t("activity.type_movie", "Movie")
      : activity.item?.type === ItemTypes.Audio
        ? t("common.audio", "Audio")
        : "-";

  const isLiveTv = activity.itemType === ItemTypes.TvChannel;

  const duration = (seconds?: number | null) => {
    if (!seconds) return "-";
    const { hours, minutes } = splitDuration(seconds);
    return hours > 0
      ? t("activity.duration_hm", "{{hours}}h {{minutes}}m", { hours, minutes: minutes.toString().padStart(2, "0") })
      : t("activity.duration_m", "{{minutes}}m", { minutes });
  };

  // Earlier years show the year instead of the time, so the date always fits its column
  const shortDate = (value?: string) => {
    const thisYear = value && new Date(value).getFullYear() === new Date().getFullYear();
    return (
      formatDateTime(
        value,
        thisYear
          ? { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }
          : { day: "numeric", month: "short", year: "numeric" },
      ) || "-"
    );
  };

  const toneClass = (k: StreamKind) => (k === "direct" ? "text-accent" : "text-warning");

  const cells = (
    <>
      {selecting ? (
        <span className="flex justify-center">{checkbox}</span>
      ) : (
        <span
          className={cn(
            "h-14 rounded-xl border flex flex-col items-center justify-center gap-1 font-bold",
            toneClass(kind),
            kind === "direct" ? "bg-accent/10 border-accent/20" : "bg-warning/10 border-warning/20",
          )}
        >
          {kind === "direct" ? <CheckCircle2 size={16} aria-hidden="true" /> : <Cpu size={16} aria-hidden="true" />}
          <span className="max-w-full px-0.5 truncate">{chipLabel[kind]}</span>
        </span>
      )}

      <span className="min-w-0 grid gap-y-0.5">
        <span className="truncate text-sm font-bold text-gray-200">{title}</span>
        <span className="truncate text-gray-400">{subtitle ?? typeLabel}</span>
        <span className="truncate text-gray-500">
          <span className="font-bold text-primary-soft">{activity.userName}</span>
          {activity.client && ` · ${activity.client}`}
        </span>
      </span>

      <span className="min-w-0 grid gap-y-0.5 text-right tabular-nums">
        <span className="truncate text-sm font-bold text-gray-200">{duration(activity.playDuration)}</span>
        <span className="truncate text-gray-400">{shortDate(activity.dateCreated)}</span>
        <span className="min-w-0 flex items-center justify-end gap-1 text-gray-500">
          <span className="truncate">{playsLabel}</span>
          {!selecting && (
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={cn("shrink-0 transition-transform", open && "rotate-180")}
            />
          )}
        </span>
      </span>
    </>
  );

  const playCells = (play: Activity) => {
    const playKind = getStreamKind(play);
    return (
      <>
        <span className="truncate text-gray-400">{shortDate(play.dateCreated)}</span>
        <span className={cn("truncate font-bold", toneClass(playKind))}>{chipLabel[playKind]}</span>
        <span className="truncate text-right text-gray-200">{duration(play.playDuration)}</span>
      </>
    );
  };

  if (selecting) {
    return (
      <div>
        <label className={cn(rowClass, "has-checked:bg-primary/10")}>{cells}</label>
        {group && showPlayCheckboxes && (
          <div className="px-3.5 bg-background/60 text-xs tabular-nums">
            {group.map((play) => (
              <label
                key={play.id}
                className={cn(playRowClass, "cursor-pointer grid-cols-[3.25rem_6rem_minmax(0,1fr)_5rem]")}
              >
                <span className="flex justify-center">{renderPlayCheckbox(play)}</span>
                {playCells(play)}
              </label>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={cn(rowClass, focusClass, open && "bg-surface-hover")}
      >
        {cells}
      </button>

      {open && (
        <div className="p-3.5 flex flex-col gap-3.5 bg-background/60 border-t border-border text-xs">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-gray-200 [&_dt]:text-gray-500 [&_dd]:wrap-anywhere">
            <dt>{t("common.title", "Title")}</dt>
            <dd>{subtitle ? `${title} · ${subtitle}` : title}</dd>
            <dt>{t("common.user", "User")}</dt>
            <dd className="font-bold text-primary-soft">{activity.userName}</dd>
            <dt>{t("activity.stream", "Stream")}</dt>
            <dd className={cn("font-bold", toneClass(kind))}>{streamLabel}</dd>
            <dt>{t("common.client", "Client")}</dt>
            <dd>{activity.client || "-"}</dd>
            <dt>{t("common.device", "Device")}</dt>
            <dd>{activity.device || "-"}</dd>
            <dt>{t("common.ip_address", "IP Address")}</dt>
            <dd className="tabular-nums">
              {activity.ipAddress && isRemoteIp(activity.ipAddress) ? (
                <IpLookupModal ip={activity.ipAddress} />
              ) : (
                activity.ipAddress || "-"
              )}
            </dd>
            <dt>{t("common.date_created", "Date Created")}</dt>
            <dd className="tabular-nums">{formatDateTime(activity.dateCreated) || "-"}</dd>
          </dl>

          <div className={`grid ${isLiveTv ? "grid-cols-2" : "grid-cols-3"} gap-2`}>
            <button type="button" onClick={() => onStreamInfo(activity)} className={actionClass}>
              {t("activity.stream_info", "Stream info")}
            </button>
            {/* Live TV channels have no library item page to link to */}
            {!isLiveTv && (
              <Link href={`/libraries/items/${activity.itemId}`} className={actionClass}>
                {t("activity.open_title", "Open title")}
              </Link>
            )}
            <Link href={`/users/${activity.userId}`} className={actionClass}>
              {t("activity.open_user", "Open user")}
            </Link>
          </div>

          {group && (
            <div className="tabular-nums">
              <div className="pb-2 grid grid-cols-[6rem_minmax(0,1fr)_7rem] gap-x-3 font-bold text-gray-500">
                <span className="truncate">{playsLabel}</span>
                <span className="truncate">{transcode}</span>
                <span className="truncate text-right">{t("activity.total_playback", "Total Playback")}</span>
              </div>
              {group.map((play) => (
                <button
                  key={play.id}
                  type="button"
                  onClick={() => onStreamInfo(play)}
                  title={t("activity.view_stream_info", "View stream details")}
                  className={cn(playRowClass, focusClass, "cursor-pointer grid-cols-[6rem_minmax(0,1fr)_7rem]")}
                >
                  {playCells(play)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
