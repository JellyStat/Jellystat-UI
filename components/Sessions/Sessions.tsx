import { useEffect, useState } from "react";
import { MonitorPlay } from "lucide-react";
import { useTranslation } from "react-i18next";
import { wsClient } from "@/lib/wsClient";
import { WebsocketMessage } from "@/lib/models/WebsocketMessage";
import WebSocketMessageTypes from "@/lib/models/enums/WebSocketMessageTypes";
import SessionItem from "@/lib/models/sessionItem";
import SessionCard from "./SessionCard";
import NoData from "../ErrorCards/NoData";
import { StatusIndicator } from "@/components/ui";

export default function Sessions() {
  const { t } = useTranslation("common");
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const eventTag = WebSocketMessageTypes.Sessions.toString();

  useEffect(() => {
    const handler = (msg: WebsocketMessage<SessionItem[]>) => {
      const payload = msg?.data;
      if (!payload) {
        console.warn("Received sessions message with no data");
        return;
      }

      // The server sends the full current session list; a single object means it's the only active session
      const list = Array.isArray(payload) ? payload : [payload as SessionItem];
      setSessions([...list].sort((a, b) => (a.userName ?? "").localeCompare(b.userName ?? "")));
    };

    // Ask for the current list instead of waiting for the server's next change-driven push
    const requestSnapshot = () => wsClient.send({ type: eventTag });

    wsClient.on(eventTag, handler);
    wsClient.on("open", requestSnapshot);
    requestSnapshot();
    return () => {
      wsClient.off(eventTag, handler);
      wsClient.off("open", requestSnapshot);
    };
  }, [eventTag]);

  return (
    <div className="flex flex-col w-full animate-in fade-in duration-500">
      {/* Section Header */}
      <div className="flex items-center gap-3 mb-6">
        <StatusIndicator
          tone={sessions.length == 0 ? "neutral" : "success"}
          pulse={sessions.length > 0}
          label={sessions.length == 0 ? t("empty.no_active_streams", "No active streams") : t("sessions.live", "Live")}
        />
        <h2 className="text-xl font-bold text-fg-strong tracking-tight flex items-center gap-2">
          {t("sessions.active_streams", "Active Streams")}
        </h2>
      </div>

      <div className="w-full">
        {sessions.length === 0 ? (
          /* Empty State */
          <NoData
            Icon={MonitorPlay}
            title={t("empty.no_active_sessions", "No active sessions")}
            message={t("empty.waiting_for_users_to_start_playing_media", "Waiting for users to start playing media")}
          />
        ) : (
          /* Responsive Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 3xl:grid-cols-3 gap-6">
            {sessions.map((s: SessionItem) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
