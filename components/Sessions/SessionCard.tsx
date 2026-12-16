import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Play, Pause, Tv, User } from "lucide-react";

import { API_BASE } from "@/lib/api";
import SessionItem from "@/lib/models/sessionItem";
import ItemTypes from "@/lib/models/enums/ItemTypes";
import ItemTypeIcons from "@/lib/declarations/itemIcons";
import ItemImage from "../ItemImage/ItemImage";
import DeviceIcon from "../DeviceIcon/DeviceIcon";
import { formatTime } from "@/lib/dateFormat";

export type SessionCardProps = {
  session: SessionItem;
};

// --- HELPER FUNCTIONS ---
function convertBitrate(bitrate: number) {
  if (!bitrate) return "N/A";
  const kbps: number = parseFloat((bitrate / 1000).toFixed(1));
  const mbps: number = parseFloat((bitrate / 1000000).toFixed(1));
  return kbps >= 1000 ? `${mbps} Mbps` : `${kbps} Kbps`;
}

function getContainer(item: SessionItem) {
  let transcodeContainer = "";
  if (item.transcodingInfo && item.transcodingInfo.container) {
    transcodeContainer = ` -> ${item.transcodingInfo.container.toUpperCase()}`;
  }

  let nowPlayingContainer = item?.nowPlayingItem?.container ?? "";
  if (item?.nowPlayingItem?.type === ItemTypes.TvChannel) {
    nowPlayingContainer = "LiveTV";
  }
  return `${nowPlayingContainer.toUpperCase()}${transcodeContainer}`;
}

function getAudio(session: SessionItem, t: TFunction) {
  const item = session.nowPlayingItem;
  const streamIndex = session.playState?.audioStreamIndex ?? -1;
  const validStreamIndex = streamIndex >= 0 && streamIndex < (item?.mediaStreams?.length ?? 0);

  const transcodeType =
    session.transcodingInfo && !session.transcodingInfo.isAudioDirect
      ? t("common.transcode", "Transcode")
      : t("common.direct_play", "Direct Play");
  const transcodeCodec =
    session.transcodingInfo && !session.transcodingInfo.isAudioDirect && session.transcodingInfo.audioCodec
      ? ` -> ${session.transcodingInfo.audioCodec.toUpperCase()}-${session.transcodingInfo.audioChannels ?? ""}Ch`
      : "";

  const originalCodec =
    item?.type === ItemTypes.Audio
      ? (item.container ?? "").toUpperCase()
      : item?.mediaStreams && validStreamIndex
        ? `${(item.mediaStreams[streamIndex]?.codec ?? "").toUpperCase()}${item.mediaStreams[streamIndex]?.channels ? `-${item.mediaStreams[streamIndex].channels}Ch` : ""}`
        : "";

  // Live TV has no audio stream index; when the audio isn't transcoded the output matches the source
  const info = session.transcodingInfo;
  if (!validStreamIndex && item?.type === ItemTypes.TvChannel && info?.audioCodec) {
    const codec = `${info.audioCodec.toUpperCase()}${info.audioChannels ? `-${info.audioChannels}Ch` : ""}`;
    return `${transcodeType} (${info.isAudioDirect ? codec : `-> ${codec}`})`;
  }

  const hasNoStream = !validStreamIndex && item?.type !== ItemTypes.Audio;
  return hasNoStream ? "" : originalCodec ? `${transcodeType} (${originalCodec}${transcodeCodec})` : transcodeType;
}

function getAudioBitrate(session: SessionItem) {
  const mediaTypeAudio = session.nowPlayingItem?.type === ItemTypes.Audio;
  const streamIndex = session.playState?.audioStreamIndex ?? -1;
  if ((streamIndex === undefined || streamIndex === -1) && !mediaTypeAudio) return "";

  let transcodeBitRate = "";
  let originalBitrate = "";

  const bitRate = session.nowPlayingItem?.mediaStreams?.[streamIndex]?.bitRate;
  if (bitRate) {
    originalBitrate = convertBitrate(bitRate);
  } else if (transcodeBitRate) {
    originalBitrate = "N/A";
  }
  return `${originalBitrate}${transcodeBitRate}`;
}

function getVideoResolution(videoHeight: number | null | undefined) {
  if (!videoHeight) return "";
  if (videoHeight > 2160) return "8K";
  if (videoHeight > 1080) return "4K";
  if (videoHeight > 720) return "1080p";
  if (videoHeight > 480) return "720p";
  if (videoHeight > 360) return "480p";
  if (videoHeight > 240) return "360p";
  return "240p";
}

function getVideo(session: SessionItem, t: TFunction) {
  const videoStream = session.nowPlayingItem?.mediaStreams?.find((stream) => stream.type === "Video");
  if (!videoStream) return "";

  let transcodeType = t("common.direct_play", "Direct Play");
  let transcodeVideoCodec = "";
  let transcodeVideoResolution = "";

  if (session.transcodingInfo && !session.transcodingInfo.isVideoDirect) {
    transcodeType = t("common.transcode", "Transcode");
    transcodeVideoResolution = getVideoResolution(session.transcodingInfo.height);
    transcodeVideoCodec = ` -> ${session.transcodingInfo.videoCodec?.toUpperCase()}-${transcodeVideoResolution}`;
  }

  // Live TV streams don't describe themselves; when the video isn't transcoded the output matches the source
  const directInfo = session.transcodingInfo?.isVideoDirect ? session.transcodingInfo : undefined;
  const originalVideoCodec = (videoStream.codec ?? directInfo?.videoCodec)?.toUpperCase();
  const videoResolution = getVideoResolution(videoStream.height ?? directInfo?.height);
  const original = [originalVideoCodec, videoResolution].filter(Boolean).join("-");

  return `${transcodeType} (${original}${transcodeVideoCodec})`;
}

function getVideoBitrate(session: SessionItem) {
  const videoStream = session.nowPlayingItem?.mediaStreams?.find((stream) => stream.type === "Video");
  if (!videoStream) return "";

  let transcodeBitrate = "";
  if (session.transcodingInfo && !session.transcodingInfo.isVideoDirect && session.transcodingInfo.bitrate) {
    transcodeBitrate = ` -> ${convertBitrate(session.transcodingInfo.bitrate)}`;
  }

  let originalBitrate = "";
  if (videoStream.bitRate) {
    originalBitrate = convertBitrate(videoStream.bitRate);
  }

  return `${originalBitrate}${transcodeBitrate}`;
}

// --- SUB-COMPONENT ---
function LabeledText({ label, value }: { label: string; value: string | undefined | null }) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-2 w-full flex-nowrap">
      <span className="text-xs text-fg-subtle font-bold uppercase tracking-wider w-20 text-right shrink-0">{label}</span>
      <span className="text-xs text-fg font-medium truncate" title={value}>
        {value}
      </span>
    </div>
  );
}

// --- MAIN COMPONENT ---
export default function SessionCard({ session }: SessionCardProps) {
  const router = useRouter();
  const { t } = useTranslation("common");
  const [failedUserImage, setFailedUserImage] = useState<string | null>(null);

  if (!session || !session.nowPlayingItem) return null;

  const item = session.nowPlayingItem;
  const isLiveTv = item.type === ItemTypes.TvChannel;

  // Images
  const imageUrl =
    (item?.seriesId ?? item?.id)
      ? `${API_BASE}/Proxy/Images/Items/Primary?Id=${encodeURIComponent(item?.seriesId ?? item?.id ?? "")}&Width=160&ServerId=${encodeURIComponent(session.serverId ?? "")}`
      : "";
  const backgroundImage = `${API_BASE}/Proxy/Images/Items/Backdrop?Id=${encodeURIComponent(item?.seriesId ?? item?.id ?? "")}&Width=600&Quality=80&ServerId=${encodeURIComponent(session.serverId ?? "")}`;
  const userImage = `${API_BASE}/Proxy/Images/User/Primary?ServerId=${encodeURIComponent(session.serverId ?? "")}&Id=${encodeURIComponent(session.userId ?? "")}&Width=80`;

  // Telemetry strings
  const container = getContainer(session);
  const video = getVideo(session, t);
  const videoBitrate = getVideoBitrate(session);
  const audio = getAudio(session, t);
  const audioBitrate = getAudioBitrate(session);
  const ip = session.ipAddress ?? "";

  // Time & Progress
  const TICKS_PER_MS = 10000;
  const remainingTicks = (item?.runtimeTicks ?? 0) - (session.playState?.positionTicks ?? 0);
  const etaDate = new Date(Date.now() + remainingTicks / TICKS_PER_MS);
  const eta = formatTime(etaDate);
  const progressVal = ((session.playState?.positionTicks ?? 0) / (item?.runtimeTicks ?? 1)) * 100;

  const subtitles = (item?.mediaStreams ?? [])[session.playState?.subtitleStreamIndex ?? -1]?.displayTitle ?? "";
  const TypeIcon = ItemTypeIcons[item.type ?? ItemTypes.Unknown] ?? Tv;
  const indexString = item.parentIndexNumber && item.indexNumber ? `S${item.parentIndexNumber} - E${item.indexNumber}` : null;

  return (
    <div className="relative flex flex-col bg-surface border border-border rounded-2xl overflow-hidden shadow-card hover:border-accent/40 hover:shadow-raised transition-all duration-300 group">
      {/* Background Blur Image */}
      <div
        className="absolute inset-0 bg-cover bg-center z-0 opacity-30 mix-blend-screen light:mix-blend-multiply"
        style={{ backgroundImage: `url('${backgroundImage}')` }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 to-background/60 z-0"></div>

      {/* Top Section: Media Cover + Telemetry Data */}
      <div className="relative z-10 flex h-[240px]">
        {/* Left: Poster */}
        <div className="hidden xl:block shrink-0 h-full border-r border-fg-strong/5">
          <ItemImage
            imageUrl={imageUrl}
            imageHash={item.imageHash}
            width={160}
            height="100%"
            borderRadius={[16, 0, 0, 0]}
            onClick={isLiveTv ? undefined : () => router.push(`/libraries/items/${encodeURIComponent(item?.id ?? "")}`)}
          />
        </div>

        {/* Right: Telemetry Information */}
        <div className="flex-1 flex flex-col p-3.5 justify-between min-w-0">
          {/* Header Row (Device Name & Icon) */}
          <div className="flex justify-between items-start gap-2 mb-2 w-full">
            <div className="flex flex-col gap-1 w-full min-w-0 mt-1">
              <LabeledText label={t("common.device", "Device")} value={session.deviceName} />
              <LabeledText label={t("common.client", "Client")} value={session.client} />
            </div>

            {/* Device Icon Mapper */}
            <div className="shrink-0 flex items-center justify-center p-2 bg-background/50 border border-border rounded-xl shadow-inner">
              <DeviceIcon
                client={session.client ?? ""}
                deviceName={session.deviceName ?? ""}
                deviceIconUrl={
                  session.deviceIconUrl
                    ? `${API_BASE}/Proxy/Images/Devices?ServerId=${encodeURIComponent(session.serverId ?? "")}&iconUrl=${encodeURIComponent(session.deviceIconUrl)}`
                    : ""
                }
                className="w-6 h-6 drop-shadow-lg"
              />
            </div>
          </div>

          {/* Details Row */}
          <div className="flex flex-col gap-1.5 w-full">
            <LabeledText label={t("common.container", "Container")} value={container} />
            {session.nowPlayingItem.type != ItemTypes.Audio && (
              <LabeledText label={t("common.video", "Video")} value={`${video} ${videoBitrate}`} />
            )}
            <LabeledText label={t("common.audio", "Audio")} value={`${audio} ${audioBitrate}`} />
            <LabeledText label={t("session.subtitles", "Subtitles")} value={subtitles} />
          </div>

          {/* Footer Row (IP, ETA, Time) */}
          <div className="flex flex-col gap-1 w-full mt-auto pt-2 border-t border-fg-strong/5">
            <LabeledText label={t("common.ip_address", "IP Address")} value={ip} />
            <LabeledText label={t("session.eta", "ETA")} value={eta} />
            <div className="text-right w-full mt-1">
              <span className="text-xs font-mono text-fg-muted bg-background/50 px-2 py-1 rounded shadow-inner border border-border">
                {session.playState?.positionTicks?.ticksToTimeString?.() || "0:00"} /{" "}
                {item?.runtimeTicks?.ticksToTimeString?.() || "0:00"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative z-10 w-full h-1.5 bg-black/50 border-y border-on-media/5">
        <div
          className="h-full bg-gradient-to-r from-primary to-accent shadow-[0_0_10px_rgba(0,164,220,0.4)] transition-all duration-1000 ease-out"
          style={{ width: `${Math.min(100, Math.max(0, progressVal))}%` }}
        ></div>
      </div>

      {/* Bottom Section: Title & User */}
      <div className="relative z-10 p-3 bg-surface/80 flex items-center justify-between gap-4">
        {/* Title & Status */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`p-1.5 rounded-full ${session.isPaused ? "bg-warning/20 text-warning" : "bg-success/20 text-success"} shrink-0`}
          >
            {session.isPaused ? <Pause size={14} className="fill-current" /> : <Play size={14} className="fill-current" />}
          </div>
          <div className="flex flex-col min-w-0">
            {isLiveTv ? (
              // Live TV channels have no library item page to link to
              <span className="text-sm font-bold text-fg-strong truncate drop-shadow-sm">
                {item?.name}
                {item.currentProgram?.name ? ` - ${item.currentProgram.name}` : ""}
              </span>
            ) : (
              <Link
                href={`/libraries/items/${encodeURIComponent(item?.id ?? "")}`}
                className="text-sm font-bold text-fg-strong truncate drop-shadow-sm hover:text-primary-soft transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
              >
                {item.seriesName ? `${item.seriesName} : ` : ""}
                {item?.name}
              </Link>
            )}
            {item?.type === ItemTypes.Episode && (
              <div className="flex items-center gap-1.5 text-xs text-fg-muted font-bold uppercase tracking-wider mt-0.5">
                <TypeIcon size={10} />
                {indexString && <span className="truncate">{indexString}</span>}
              </div>
            )}
          </div>
        </div>

        {/* User Info */}
        <div className="flex items-center gap-2 shrink-0 bg-background/50 pl-3 pr-1 py-1 rounded-full border border-border shadow-inner">
          <Link
            href={`/users/${encodeURIComponent(session.userId ?? "")}`}
            className="text-xs font-bold text-fg hover:text-primary-soft transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
          >
            {session.userName}
          </Link>
          {failedUserImage !== userImage ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={userImage}
              alt={session.userName}
              className="w-6 h-6 rounded-full object-cover border border-fg-strong/10"
              onError={() => setFailedUserImage(userImage)}
            />
          ) : (
            // Fallback avatar icon for users without a profile image
            <div className="w-6 h-6 rounded-full flex items-center justify-center bg-surface border border-fg-strong/10 text-fg-muted shrink-0">
              <User size={14} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
