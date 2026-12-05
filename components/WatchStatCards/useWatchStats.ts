import { useEffect, useState, useCallback } from "react";
import { GridifyQueryBuilder, ConditionalOperator as op } from "gridify-client";

import client from "@/lib/api";
import ItemTypes from "@/lib/models/enums/ItemTypes";

export type WatchStatItem = {
  id: string;
  name: string;
  value: number;
  serverId?: string;
  navLink?: string;
};

/** Loads every watch statistics leaderboard for the last days days. The user leaderboard is only loaded for admins. */
export function useWatchStats(days: number, isAdmin: boolean) {
  // --- STATE ---
  // individual loading states so each card shows its loader until its api call resolves
  const [loadingStates, setLoadingStates] = useState({
    viewedMovies: true,
    popularMovies: true,
    viewedShows: true,
    popularShows: true,
    libraries: true,
    clients: true,
    users: isAdmin,
    streams: true,
  });

  const [data, setData] = useState({
    viewedMovies: [] as WatchStatItem[],
    popularMovies: [] as WatchStatItem[],
    viewedShows: [] as WatchStatItem[],
    popularShows: [] as WatchStatItem[],
    libraries: [] as WatchStatItem[],
    clients: [] as WatchStatItem[],
    users: [] as WatchStatItem[],
    streams: [] as WatchStatItem[],
  });

  // --- DATA FETCHING ---
  const fetchAllStats = useCallback(() => {
    // mark all loaders true and clear previous data while new fetch starts
    setLoadingStates({
      viewedMovies: true,
      popularMovies: true,
      viewedShows: true,
      popularShows: true,
      libraries: true,
      clients: true,
      users: isAdmin,
      streams: true,
    });
    setData({
      viewedMovies: [],
      popularMovies: [],
      viewedShows: [],
      popularShows: [],
      libraries: [],
      clients: [],
      users: [],
      streams: [],
    });

    // Reusable Queries
    const movieQuery = new GridifyQueryBuilder()
      .addCondition("playCount", op.GreaterThan, 0)
      .and()
      .addCondition("type", op.Equal, ItemTypes.Movie.toString())
      .addOrderBy("playCount", true)
      .addOrderBy("LatestActivityDate", true)
      .setPageSize(5)
      .build();

    const seriesQuery = new GridifyQueryBuilder()
      .addCondition("playCount", op.GreaterThan, 0)
      .and()
      .addCondition("type", op.Equal, ItemTypes.Series.toString())
      .addOrderBy("playCount", true)
      .addOrderBy("LatestActivityDate", true)
      .setPageSize(5)
      .build();

    const transcodeQuery = new GridifyQueryBuilder()
      .addCondition("playCount", op.GreaterThan, 0)
      .addOrderBy("playCount", true)
      .setPageSize(5)
      .build();

    const genericQuery = new GridifyQueryBuilder()
      .addCondition("playCount", op.GreaterThan, 0)
      .addOrderBy("playCount", true)
      .addOrderBy("LatestActivityDate", true)
      .setPageSize(5)
      .build();

    // Fire all requests concurrently and update each card as it completes
    client.Stats.getItemStats({ days }, movieQuery)
      .then((res) => {
        const items = Array.isArray(res?.data) ? res!.data : [];
        setData((prev) => ({
          ...prev,
          viewedMovies: items.map((m: any) => ({
            id: m.id,
            name: m.name,
            value: m.playCount ?? 0,
            navLink: `/libraries/items/${m.id}`,
            serverId: m.serverId,
          })),
        }));
      })
      .catch((err) => console.error("Failed to load viewed movies", err))
      .finally(() => setLoadingStates((s) => ({ ...s, viewedMovies: false })));

    client.Stats.getMostPopularItems({ days }, movieQuery)
      .then((res) => {
        const items = Array.isArray(res?.data) ? res!.data : [];
        setData((prev) => ({
          ...prev,
          popularMovies: items.map((m: any) => ({
            id: m.id,
            name: m.name,
            value: m.playCount ?? 0,
            navLink: `/libraries/items/${m.id}`,
            serverId: m.serverId,
          })),
        }));
      })
      .catch((err) => console.error("Failed to load popular movies", err))
      .finally(() => setLoadingStates((s) => ({ ...s, popularMovies: false })));

    client.Stats.getItemStats({ days }, seriesQuery)
      .then((res) => {
        const items = Array.isArray(res?.data) ? res!.data : [];
        setData((prev) => ({
          ...prev,
          viewedShows: items.map((m: any) => ({
            id: m.id,
            name: m.name,
            value: m.playCount ?? 0,
            navLink: `/libraries/items/${m.id}`,
            serverId: m.serverId,
          })),
        }));
      })
      .catch((err) => console.error("Failed to load viewed shows", err))
      .finally(() => setLoadingStates((s) => ({ ...s, viewedShows: false })));

    client.Stats.getMostPopularItems({ days }, seriesQuery)
      .then((res) => {
        const items = Array.isArray(res?.data) ? res!.data : [];
        setData((prev) => ({
          ...prev,
          popularShows: items.map((m: any) => ({
            id: m.id,
            name: m.name,
            value: m.playCount ?? 0,
            navLink: `/libraries/items/${m.id}`,
            serverId: m.serverId,
          })),
        }));
      })
      .catch((err) => console.error("Failed to load popular shows", err))
      .finally(() => setLoadingStates((s) => ({ ...s, popularShows: false })));

    client.Stats.getLibraryStats({ days }, genericQuery)
      .then((res) => {
        const items = Array.isArray(res?.data) ? res!.data : [];
        setData((prev) => ({
          ...prev,
          libraries: items.map((m: any) => ({
            id: m.id,
            name: m.name,
            value: m.playCount ?? 0,
            navLink: `/libraries/${m.id}`,
            serverId: m.serverId,
          })),
        }));
      })
      .catch((err) => console.error("Failed to load libraries", err))
      .finally(() => setLoadingStates((s) => ({ ...s, libraries: false })));

    client.Stats.getMostUsedClients({ days }, genericQuery)
      .then((res) => {
        const items = Array.isArray(res?.data) ? res!.data : [];
        setData((prev) => ({
          ...prev,
          clients: items.map((m: any) => ({ id: m.clientName, name: m.clientName, value: m.playCount ?? 0 })),
        }));
      })
      .catch((err) => console.error("Failed to load clients", err))
      .finally(() => setLoadingStates((s) => ({ ...s, clients: false })));

    if (isAdmin) {
      client.Stats.getUserStats({ days }, genericQuery)
        .then((res) => {
          const items = Array.isArray(res?.data) ? res!.data : [];
          setData((prev) => ({
            ...prev,
            users: items.map((m: any) => ({ id: m.id, name: m.username, value: m.playCount ?? 0, navLink: `/users/${m.id}` })),
          }));
        })
        .catch((err) => console.error("Failed to load users", err))
        .finally(() => setLoadingStates((s) => ({ ...s, users: false })));
    }

    client.Stats.getTranscodeStats({ days }, transcodeQuery)
      .then((res) => {
        const items = Array.isArray(res?.data) ? res!.data : [];
        setData((prev) => ({
          ...prev,
          streams: items.map((m: any) => ({ id: m.name, name: m.name, value: m.playCount ?? 0 })),
        }));
      })
      .catch((err) => console.error("Failed to load streams", err))
      .finally(() => setLoadingStates((s) => ({ ...s, streams: false })));
  }, [days, isAdmin]);

  useEffect(() => {
    fetchAllStats();
  }, [fetchAllStats]);

  return { data, loadingStates };
}
