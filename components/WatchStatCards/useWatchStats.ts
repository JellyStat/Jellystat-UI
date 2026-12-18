import { useEffect, useState } from "react";
import { GridifyQueryBuilder, ConditionalOperator as op } from "gridify-client";
import type { IGridifyQuery } from "gridify-client";

import client from "@/lib/api";
import ItemTypes from "@/lib/models/enums/ItemTypes";
import type { WidgetMetric } from "@/lib/dashboard/layout";

export type WatchStatItem = {
  id: string;
  name: string;
  value: number;
  serverId?: string;
  navLink?: string;
};

export type WatchStat =
  | "viewedMovies"
  | "popularMovies"
  | "viewedShows"
  | "popularShows"
  | "viewedMusic"
  | "popularMusic"
  | "libraries"
  | "clients"
  | "users"
  | "streams"
  | "transcodeReasons"
  | "transcodeDevices";

type Row = { playCount?: number | null; playDuration?: number | null; [key: string]: any };

type Source = {
  fetch: (days: number, query: IGridifyQuery) => Promise<{ data?: Row[] } | null | undefined>;
  toItem: (row: Row) => Omit<WatchStatItem, "value">;
  type?: ItemTypes;
  // Transcode stats have no activity date to break ties with
  noActivityDate?: boolean;
};

const item = (m: Row) => ({ id: m.id, name: m.name, navLink: `/libraries/items/${m.id}`, serverId: m.serverId });

const sources: Record<WatchStat, Source> = {
  viewedMovies: { fetch: (days, q) => client.Stats.getItemStats({ days }, q), toItem: item, type: ItemTypes.Movie },
  popularMovies: { fetch: (days, q) => client.Stats.getMostPopularItems({ days }, q), toItem: item, type: ItemTypes.Movie },
  viewedShows: { fetch: (days, q) => client.Stats.getItemStats({ days }, q), toItem: item, type: ItemTypes.Series },
  popularShows: { fetch: (days, q) => client.Stats.getMostPopularItems({ days }, q), toItem: item, type: ItemTypes.Series },
  viewedMusic: { fetch: (days, q) => client.Stats.getItemStats({ days }, q), toItem: item, type: ItemTypes.Audio },
  popularMusic: { fetch: (days, q) => client.Stats.getMostPopularItems({ days }, q), toItem: item, type: ItemTypes.Audio },
  libraries: {
    fetch: (days, q) => client.Stats.getLibraryStats({ days }, q),
    toItem: (m) => ({ id: m.id, name: m.name, navLink: `/libraries/${m.id}`, serverId: m.serverId }),
  },
  clients: {
    fetch: (days, q) => client.Stats.getMostUsedClients({ days }, q),
    toItem: (m) => ({ id: m.clientName, name: m.clientName }),
  },
  users: {
    fetch: (days, q) => client.Stats.getUserStats({ days }, q),
    toItem: (m) => ({ id: m.id, name: m.username, navLink: `/users/${m.id}` }),
  },
  streams: {
    fetch: (days, q) => client.Stats.getTranscodeStats({ days }, q),
    toItem: (m) => ({ id: m.name, name: m.name }),
    noActivityDate: true,
  },
  transcodeReasons: {
    fetch: (days, q) => client.Stats.getTranscodeReasonStats({ days }, q),
    // Jellyfin sends identifiers such as "AudioCodecNotSupported"
    toItem: (m) => ({ id: m.name, name: m.name.replace(/([a-z])([A-Z])/g, "$1 $2") }),
    noActivityDate: true,
  },
  transcodeDevices: {
    fetch: (days, q) => client.Stats.getTranscodeDeviceStats({ days }, q),
    toItem: (m) => ({ id: m.name, name: m.name }),
    noActivityDate: true,
  },
};

function buildQuery(source: Source, metric: WidgetMetric) {
  const builder = new GridifyQueryBuilder().addCondition("playCount", op.GreaterThan, 0);
  if (source.type) builder.and().addCondition("type", op.Equal, source.type.toString());
  builder.addOrderBy(metric === "duration" ? "playDuration" : "playCount", true);
  if (!source.noActivityDate) builder.addOrderBy("LatestActivityDate", true);
  return builder.setPageSize(5).build();
}

/** Loads one watch statistics leaderboard for the last days days, ranked by play count or by play duration. */
export function useWatchStat(stat: WatchStat, days: number, metric: WidgetMetric) {
  const [state, setState] = useState<{ items: WatchStatItem[]; loading: boolean }>({ items: [], loading: true });

  useEffect(() => {
    let cancelled = false;
    setState({ items: [], loading: true });

    const source = sources[stat];
    source
      .fetch(days, buildQuery(source, metric))
      .then((res) => {
        const rows = Array.isArray(res?.data) ? res!.data : [];
        const items = rows.map((m) => ({
          ...source.toItem(m),
          value: (metric === "duration" ? m.playDuration : m.playCount) ?? 0,
        }));
        if (!cancelled) setState({ items, loading: false });
      })
      .catch((err) => {
        console.error(`Failed to load ${stat}`, err);
        if (!cancelled) setState({ items: [], loading: false });
      });

    return () => {
      cancelled = true;
    };
  }, [stat, days, metric]);

  return state;
}
