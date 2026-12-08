import { Info, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import Activity from "@/lib/models/activity";
import { formatDateTime } from "@/lib/dateFormat";
import "@/types/global-extensions";
import { Button, cn, IconButton, Modal, ModalPanel, ModalTitle } from "@/components/ui";
import { IpLookupModal } from "@/components/ActivityTable/IpLookUpModal";
import { getStreamKind } from "@/components/ActivityTable/activityRow";
import { isRemoteIp } from "@/components/ActivityTable/isRemoteIp";

type Props = {
  activity: Activity | null;
  onClose: () => void;
  onStreamInfo: (activity: Activity) => void;
};

/** Read-only view of an unlinked activity row, laid out like the activity table's expanded row. */
export default function ActivityInfoDialog({ activity, onClose, onStreamInfo }: Props) {
  const { t } = useTranslation("common");

  const kind = activity ? getStreamKind(activity) : "direct";
  const streams = [
    ...(kind === "video" || kind === "both" ? [t("common.video", "Video")] : []),
    ...(kind === "audio" || kind === "both" ? [t("common.audio", "Audio")] : []),
  ].join(", ");
  const transcode = t("common.transcode", "Transcode");
  const streamLabel = kind === "direct" ? t("common.direct", "Direct") : streams ? `${transcode}: ${streams}` : transcode;

  return (
    <Modal open={activity !== null} onClose={onClose}>
      <ModalPanel size="lg" className="p-0 md:p-0">
        {activity && (
          <>
            <div className="flex items-start justify-between gap-4 border-b border-border px-4 sm:px-6 pt-5 pb-4">
              <ModalTitle className="text-lg flex items-center gap-3 min-w-0">
                <Info className="text-primary shrink-0" size={22} />
                <span className="truncate">
                  {activity.seriesName ? `${activity.seriesName}: ${activity.name ?? ""}` : activity.name || ""}
                </span>
              </ModalTitle>
              <IconButton variant="bordered" label={t("common.close", "Close")} onClick={onClose}>
                <X size={18} />
              </IconButton>
            </div>

            <dl className="px-4 sm:px-6 py-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2.5 text-sm text-gray-200 [&_dt]:text-gray-500 [&_dd]:wrap-anywhere">
              <dt>{t("common.title", "Title")}</dt>
              <dd className="font-bold">{activity.name || "-"}</dd>
              {activity.seriesName && (
                <>
                  <dt>{t("common.series", "Series")}</dt>
                  <dd>{activity.seriesName}</dd>
                </>
              )}
              <dt>{t("common.type", "Type")}</dt>
              <dd>{activity.itemType || "-"}</dd>
              <dt>{t("common.user", "User")}</dt>
              <dd className="font-bold text-primary-soft">{activity.userName || "-"}</dd>
              <dt>{t("activity.stream", "Stream")}</dt>
              <dd className={cn("font-bold", kind === "direct" ? "text-accent" : "text-warning")}>{streamLabel}</dd>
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
              <dt>{t("common.container", "Container")}</dt>
              <dd>{activity.container?.toUpperCase() || "-"}</dd>
              <dt>{t("common.date_created", "Date Created")}</dt>
              <dd className="tabular-nums">{formatDateTime(activity.dateCreated) || "-"}</dd>
              <dt>{t("common.duration", "Duration")}</dt>
              <dd className="tabular-nums">{activity.duration?.secondsToDurationString?.() || "-"}</dd>
            </dl>

            <div className="flex items-center justify-end gap-2 border-t border-border px-4 sm:px-6 py-3 bg-background/40 rounded-b-2xl">
              <Button variant="secondary" size="sm" onClick={() => onStreamInfo(activity)}>
                {t("activity.stream_info", "Stream info")}
              </Button>
              <Button variant="secondary" size="sm" onClick={onClose} autoFocus>
                {t("common.close", "Close")}
              </Button>
            </div>
          </>
        )}
      </ModalPanel>
    </Modal>
  );
}
