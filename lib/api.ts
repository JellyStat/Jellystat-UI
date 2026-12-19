import type { IGridifyQuery } from "gridify-client";
import type { Server } from "./models/server";
import type { AddServer } from "./models/addServer";
import type { PagingResponse } from "./models/pagingResponse";
import type { TrackedUsers } from "./models/trackedUsers";
import type { TrackedLibraries } from "./models/trackedLibraries";
import type { Users } from "./models/users";
import type { LibrariesWithStats } from "./models/librariesWithStats";
import type { ItemsWithStats } from "./models/itemsWithStats";
import type { ActivityV1 } from "./models/activityV1";
import type { LoginModel } from "./models/loginModel";
import type { LocalUser } from "./models/localUser";
import ItemsWithParentData from "./models/itemsWithParentData";
import { SystemInfo } from "./models/systemInfo";
import Activity from "./models/activity";
import { MostUsedClients } from "./models/mostUsedClients";
import { UserStats } from "./models/userStats";
import { TranscodeStats } from "./models/transcodeStats";
import { MigrateActivity } from "./models/MigrateActivity";
import { Token } from "./models/token";
import { ChartStats } from "./models/chartStats";
import StatMetric from "./models/enums/statMetric";
import TrendInterval from "./models/enums/trendInterval";
import { GenreStats } from "./models/genreStats";
import { CountModel } from "./models/countModel";
import { TaskSettings } from "./models/taskSettings";
import { Tasks as TaskTypes } from "./models/enums/Tasks";
import { LogsModel } from "./models/LogsModel";
import { RecentlyAdded } from "./models/RecentlyAdded";
import { CountModelWithSize } from "./models/countModelWithSize";
import { BackupModel } from "./models/backupModel";
import type { TimelineEntry } from "./models/timelineEntry";
import { VersionInfo } from "./models/VersionInfo";
import type { ApiKeyInfo, CreateApiKey, CreatedApiKey } from "./models/apiKey";
import type { GeolocationInfo } from "./models/geolocationInfo";
import type WebhookEvents from "./models/enums/WebhookEvents";
import type { EventWebhook, WebhookDeliveryResult, WebhookEventInfo } from "./models/webhooks";
import type {
  ReportCapabilities,
  ReportDataResult,
  ReportDataSource,
  ReportDefinition,
  ReportDeliverRequest,
  ReportDeliveryResult,
  ReportDetail,
  ReportFontFamily,
  ReportParameter,
  ReportParameterOption,
  ReportRenderModel,
  ReportRenderRequest,
  ReportSchedule,
  ReportImportResult,
  ReportSummary,
  SaveReport,
} from "./models/reports";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

class ApiError extends Error {
  status: number;
  statusText: string;
  raw?: string;

  constructor(message: string, status: number, statusText: string, raw?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.statusText = statusText;
    this.raw = raw;
  }
}

function getServerId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem("jellystat_serverId");
  } catch {
    return null;
  }
}

function logoutAndRedirect(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("jellystat_token");
    localStorage.removeItem("jellystat_refreshToken");
    localStorage.removeItem("jellystat_config");
  } catch {
    /* ignore localStorage errors */
  }
  try {
    window.location.href = "/login";
  } catch {
    /* ignore */
  }
}

function getAuthHeader(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const t = localStorage.getItem("jellystat_token");
    return t ? `Bearer ${t}` : undefined;
  } catch {
    return undefined;
  }
}

// Replays a request that got a 401 with a fresh access token. Refresh errors (including dropped connections)
// propagate to the caller untouched; only refreshToken() decides whether the session is over.
async function retryWithFreshToken(
  url: string,
  options: RequestInit | undefined,
  headers: Record<string, string>,
  sentAuth: string,
): Promise<Response> {
  // Another request may have refreshed while this one was in flight; reuse that token instead of spending
  // the refresh token again.
  if (getAuthHeader() === sentAuth) await refreshToken();
  const retryHeaders = { ...headers };
  const newAuth = getAuthHeader();
  if (newAuth) retryHeaders["Authorization"] = newAuth;
  else delete retryHeaders["Authorization"];
  return fetch(url, { ...options, headers: retryHeaders });
}

async function apiFetch<T>(path: string, options?: RequestInit, contentType: string | null = "application/json"): Promise<T> {
  // Include stored auth token (when available in browser) and allow callers to override headers
  const url = API_BASE + path;
  const authHeader = getAuthHeader();

  const mergedHeaders: Record<string, string> = {
    ...(contentType ? { "Content-Type": contentType } : {}),
    ...(authHeader ? { Authorization: authHeader } : {}),
    ...(options && (options.headers as Record<string, string>)),
  };

  let res = await fetch(url, { ...options, headers: mergedHeaders });

  // If unauthorized and we had a token, attempt one refresh+retry using the long-lived refresh token
  if (res.status === 401 && path !== "/Auth/Refresh" && path !== "/Auth/Login") {
    if (!authHeader) {
      // No token was sent, so there is nothing to refresh - the user has to sign in.
      logoutAndRedirect();
    } else {
      res = await retryWithFreshToken(url, options, mergedHeaders, authHeader);
    }
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let userMessage = "";
    try {
      const parsed = JSON.parse(text || "null");
      if (parsed && (parsed.message || parsed.error)) userMessage = parsed.message ?? parsed.error;
      else if (typeof parsed === "string") userMessage = parsed;
    } catch {
      // text wasn't JSON
    }
    if (!userMessage) userMessage = text || `${res.status} ${res.statusText}`;
    throw new ApiError(userMessage, res.status, res.statusText, text);
  }

  if (res.status === 204) return undefined as unknown as T;

  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("application/json") || ct.includes("text/json")) return res.json() as Promise<T>;

  try {
    return (await res.json()) as T;
  } catch {
    try {
      console.log("Response was not JSON, returning as text: ", await res.text());
      return (await res.text()) as unknown as T;
    } catch {
      console.log("Unable to parse response as JSON or text, returning empty object as fallback");
      return {} as T;
    }
  }
}

// raw fetch for binary/image endpoints and where we must control headers
async function apiFetchRaw(path: string, options?: RequestInit): Promise<Response> {
  // For raw fetches (images/binaries) also include Authorization when available
  const url = API_BASE + path;
  const authHeader = getAuthHeader();

  const mergedHeaders: Record<string, string> = {
    ...(options && (options.headers as Record<string, string>)),
    ...(authHeader ? { Authorization: authHeader } : {}),
  };

  let res = await fetch(url, { ...options, headers: mergedHeaders });

  // If unauthorized and we had a token, attempt one refresh+retry using the long-lived refresh token
  if (res.status === 401 && authHeader) {
    res = await retryWithFreshToken(url, options, mergedHeaders, authHeader);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let userMessage = "";
    try {
      const parsed = JSON.parse(text || "null");
      if (parsed && (parsed.message || parsed.error)) userMessage = parsed.message ?? parsed.error;
      else if (typeof parsed === "string") userMessage = parsed;
    } catch {
      // text wasn't JSON
    }
    if (!userMessage) userMessage = text || `${res.status} ${res.statusText}`;
    throw new ApiError(userMessage, res.status, res.statusText, text);
  }
  return res;
}

// Model interfaces moved to individual files under ./models/

// Updated per OpenAPI: server list is returned from Auth/Config
// /Auth/Config allows anonymous access and then strips fields like url/externalURL.
export const isAnonymousConfig = (servers: Server[] | null | undefined): boolean =>
  Array.isArray(servers) && servers.length > 0 && servers.every((s) => !s.url);

const getConfig = async (): Promise<Server[]> => {
  const sentAuth = getAuthHeader();
  const servers = await apiFetch<Server[]>("/Auth/Config");
  if (!sentAuth || !isAnonymousConfig(servers)) return servers;

  // We sent a token but got the anonymous list, so the server didn't accept it: refresh and ask again.
  // Another request may already have refreshed while this one was in flight.
  try {
    if (getAuthHeader() === sentAuth) await refreshToken();
  } catch (err) {
    console.warn("Token refresh after anonymous config response failed:", err);
    return servers;
  }
  if (!getAuthHeader()) return servers;
  return apiFetch<Server[]>("/Auth/Config");
};

// Updated per OpenAPI: use /Api/UpdateConfig to add/update a server
const addServer = async (payload: AddServer): Promise<Server> =>
  apiFetch<Server>("/Api/UpdateConfig", { method: "POST", body: JSON.stringify(payload) });

// No ServerId fallback: a missing id must never resolve to the selected server.
const deleteServer = async (serverId: string): Promise<void> =>
  apiFetch<void>(`/Api/DeleteServer${await buildQuery(undefined, { ServerId: serverId }, false)}`, {
    method: "DELETE",
  });

// Convert an IGridifyQuery into API query params using the server's expected keys
function gridifyToApiParams(grid?: IGridifyQuery | null): Record<string, any> {
  if (!grid) return {};
  const out: Record<string, any> = {};
  const g: any = grid as any;

  if (g.page != null) out.Page = g.page;
  if (g.pageSize != null) out.PageSize = g.pageSize;

  const order = g.orderBy ?? g.order;
  if (order != null) {
    if (Array.isArray(order)) out.OrderBy = order.map((o: any) => (typeof o === "string" ? o : o.field || String(o))).join(",");
    else out.OrderBy = String(order);
  }

  if (g.filter != null) out.Filter = g.filter;
  return out;
}

async function buildQuery(
  gridify?: IGridifyQuery | null,
  params?: Record<string, any>,
  allowServerIdFallback = true,
): Promise<string> {
  const fromGrid = gridifyToApiParams(gridify ?? null);
  // explicit params should override gridify-derived values
  const merged = { ...fromGrid, ...(params ?? {}) } as Record<string, any>;

  // If no ServerId was provided explicitly, try to pick it up from localStorage (browser only).
  // This allows callers to omit ServerId and rely on the user's selected server stored in localStorage.
  if (allowServerIdFallback && (merged.ServerId == null || merged.ServerId === "")) {
    try {
      const ServerId = getServerId();
      if (ServerId) merged.ServerId = ServerId;
    } catch {
      /* ignore localStorage errors */
    }
  }

  if (Object.keys(merged).length === 0) return "";

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v == null) continue;
    if (Array.isArray(v)) for (const it of v) qs.append(k, String(it));
    else qs.set(k, String(v));
  }

  const out = qs.toString();
  return out ? `?${out}` : "";
}

const getRecentlyAdded = async (gridify?: IGridifyQuery, grouped?: boolean): Promise<PagingResponse<RecentlyAdded>> => {
  const path = `/Api/RecentlyAdded${await buildQuery(gridify, { Grouped: grouped })}`;
  return apiFetch<PagingResponse<RecentlyAdded>>(path);
};

// Minimal typed models for common endpoints (subset of schema)

// Generic list endpoints
const getTrackedUsers = async (gridify?: IGridifyQuery): Promise<PagingResponse<TrackedUsers>> =>
  apiFetch<PagingResponse<TrackedUsers>>(`/Api/TrackedUsers${await buildQuery(gridify)}`);

const postTrackedUsers = (payload: TrackedUsers[]): Promise<Response> =>
  apiFetch("/Api/TrackedUsers", { method: "POST", body: JSON.stringify(payload) });

const getTrackedLibraries = async (gridify?: IGridifyQuery): Promise<PagingResponse<TrackedLibraries>> =>
  apiFetch<PagingResponse<TrackedLibraries>>(`/Api/TrackedLibraries${await buildQuery(gridify)}`);

const postTrackedLibraries = async (payload: TrackedLibraries[]): Promise<TrackedLibraries[]> =>
  apiFetch<TrackedLibraries[]>("/Api/TrackedLibraries", { method: "POST", body: JSON.stringify(payload) });

const getUsers = async (gridify?: IGridifyQuery): Promise<PagingResponse<Users>> =>
  apiFetch<PagingResponse<Users>>(`/Api/Users${await buildQuery(gridify)}`);

const getLocalUsers = async (gridify?: IGridifyQuery): Promise<PagingResponse<Users>> =>
  apiFetch<PagingResponse<Users>>(`/Api/LocalUsers${await buildQuery(gridify)}`);

const getLibraries = async (gridify?: IGridifyQuery): Promise<PagingResponse<LibrariesWithStats>> =>
  apiFetch<PagingResponse<LibrariesWithStats>>(`/Api/Libraries${await buildQuery(gridify)}`);

const getLibraryItems = async (gridify?: IGridifyQuery): Promise<PagingResponse<ItemsWithStats>> =>
  apiFetch<PagingResponse<ItemsWithStats>>(`/Api/LibraryItems${await buildQuery(gridify)}`);

const getMatchingItems = async (name?: string, gridify?: IGridifyQuery): Promise<PagingResponse<ItemsWithParentData>> =>
  apiFetch<PagingResponse<ItemsWithParentData>>(`/Api/MatchingItems${await buildQuery(gridify, { Name: name })}`);

// const insertActivity = async (payload: ActivityV1[], serverId?: string): Promise<void> => {
//   const path = `/Api/InsertActivity${await buildQuery(undefined, { ServerId: serverId })}`;
//   await apiFetch<void>(path, { method: "POST", body: JSON.stringify(payload) });
// };

// Set a local user's default server
const setLocalUserServer = (payload: { userId: string; serverId: string }): Promise<void> =>
  apiFetch<void>("/Api/SetLocalUserServer", { method: "POST", body: JSON.stringify(payload) });

const toggleAllowRemoteAuth = async (serverId?: string): Promise<Boolean> =>
  apiFetch<Boolean>(`/Api/AllowRemoteAuth${await buildQuery(undefined, { ServerId: serverId })}`);

const getTaskLogs = async (gridify?: IGridifyQuery): Promise<PagingResponse<LogsModel>> =>
  apiFetch<PagingResponse<LogsModel>>(`/Api/Logs${await buildQuery(gridify)}`);

const getBackups = async (): Promise<BackupModel[]> => apiFetch<BackupModel[]>(`/Api/Backups`);
const deleteBackups = async (params: { FileName: string }): Promise<void> =>
  apiFetch<void>(`/Api/Backups${await buildQuery(undefined, params as Record<string, any>)}`, { method: "DELETE" });

const deleteArchived = async (params: { Id: string; serverId?: string }): Promise<void> =>
  apiFetch<void>(`/Api/Archived${await buildQuery(undefined, params as Record<string, any>)}`, { method: "DELETE" });

const getVersion = async (): Promise<VersionInfo> => apiFetch<VersionInfo>(`/Api/Version`);

const checkForUpdates = async (): Promise<VersionInfo> => apiFetch<VersionInfo>(`/Api/CheckForUpdates`, { method: "POST" });

const updateUI = async (): Promise<void> => apiFetch<void>(`/Api/UpdateUI`);
// Auth
// Interface/type definitions have been moved to ./models/

const login = (payload: LoginModel): Promise<Token> =>
  apiFetch<Token>("/Auth/Login", {
    method: "POST",
    body: JSON.stringify(payload),
  });

const updateUser = (payload: LocalUser): Promise<void> =>
  apiFetch<void>("/Auth/UpdateUser", { method: "POST", body: JSON.stringify(payload) });

const createUser = (payload: LocalUser): Promise<void> =>
  apiFetch<void>("/Auth/CreateUser", { method: "POST", body: JSON.stringify(payload) });

const deleteUser = async (payload: { Id: string }): Promise<void> =>
  apiFetch<void>(`/Auth/DeleteUser${await buildQuery(undefined, payload as Record<string, any>)}`, { method: "DELETE" });

const getApiKeys = (): Promise<ApiKeyInfo[]> => apiFetch<ApiKeyInfo[]>("/ApiKeys/List");

const createApiKey = (payload: CreateApiKey): Promise<CreatedApiKey> =>
  apiFetch<CreatedApiKey>("/ApiKeys/Create", { method: "POST", body: JSON.stringify(payload) });

const deleteApiKey = async (payload: { Id: string }): Promise<void> =>
  apiFetch<void>(`/ApiKeys/Delete${await buildQuery(undefined, payload as Record<string, any>)}`, { method: "DELETE" });

// Statuses where the server looked at the refresh token and refused it. Anything else (proxy 5xx while the
// API restarts, timeouts, rate limits) says nothing about the session, so it must not log the user out.
const isRefreshRejected = (status: number): boolean => status === 400 || status === 401 || status === 403;

// One refresh at a time: when the connection comes back, every pending request and the websocket can hit a
// 401 together, and parallel refreshes would race each other to rotate the same refresh token.
let refreshInFlight: Promise<void> | null = null;

const refreshToken = (): Promise<void> => {
  if (!refreshInFlight) {
    refreshInFlight = requestTokenRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
};

// Refresh auth (no body expected)
const requestTokenRefresh = async (): Promise<void> => {
  console.log("Attempting token refresh");
  const path = "/Auth/Refresh";
  const url = API_BASE + path;

  let refresh: string | null = null;
  if (typeof window !== "undefined") {
    try {
      refresh = localStorage.getItem("jellystat_refreshToken");
    } catch {
      /* ignore */
    }
  }

  console.log("Using refresh token:", refresh ? "Yes" : "No");

  const headers: Record<string, string> = {};
  if (refresh) headers["Authorization"] = `Bearer ${refresh}`;

  let res: Response;
  try {
    res = await fetch(url, { method: "GET", headers });
  } catch (err) {
    // Network failure: the session may still be fine, so keep the tokens and let the caller retry later.
    console.error("Refresh token request failed:", err);
    throw err;
  }

  if (!res.ok) {
    console.error("Refresh token request failed with status:", res.status, res.statusText);
    const text = await res.text().catch(() => "");
    if (isRefreshRejected(res.status)) logoutAndRedirect();
    throw new ApiError(text || `${res.status} ${res.statusText}`, res.status, res.statusText, text);
  }

  // If the refresh endpoint returns a new token pair, store them
  try {
    const parsed = await res.json().catch(() => null);
    if (parsed && typeof window !== "undefined") {
      try {
        if (parsed.token) localStorage.setItem("jellystat_token", parsed.token);
        if (parsed.refreshToken) localStorage.setItem("jellystat_refreshToken", parsed.refreshToken);
      } catch {
        /* ignore localStorage failures */
      }
    }
  } catch {
    /* ignore json parse errors */
  }
};

// History
const getHistoryActivity = async (
  gridify?: IGridifyQuery,
  params?: { GroupResults?: boolean },
): Promise<PagingResponse<Activity>> =>
  apiFetch<PagingResponse<Activity>>(`/History/Activity${await buildQuery(gridify, params as Record<string, any>)}`);

const deleteHistoryActivity = async (serverId: string | undefined, ids: string[]): Promise<void> =>
  apiFetch<void>(`/History/Activity${await buildQuery(undefined, { ServerId: serverId })}`, {
    method: "DELETE",
    body: JSON.stringify(ids),
  });

const getTimeline = async (params: { UserId?: string; LibraryIds?: string[]; ServerId?: string }): Promise<TimelineEntry[]> =>
  apiFetch<TimelineEntry[]>(`/History/Timeline${await buildQuery(undefined, params as Record<string, any>)}`);

const getUnlinkedActivity = async (gridify?: IGridifyQuery): Promise<PagingResponse<Activity>> =>
  apiFetch<PagingResponse<Activity>>(`/History/UnlinkedActivity${await buildQuery(gridify)}`);

const deleteUnlinkedActivity = async (serverId: string | undefined, itemIds: string[]): Promise<number> =>
  apiFetch<number>(`/History/UnlinkedActivity${await buildQuery(undefined, { ServerId: serverId })}`, {
    method: "DELETE",
    body: JSON.stringify(itemIds),
  });

const migrateActivity = async (payload: MigrateActivity[]): Promise<MigrateActivity[]> =>
  apiFetch<MigrateActivity[]>("/History/MigrateActivity", { method: "POST", body: JSON.stringify(payload) });

// Proxy image helpers (return Blob)
const getProxyDeviceImage = async (serverId?: string, deviceName?: string): Promise<Blob> => {
  const path = `/Proxy/Images/Devices${await buildQuery(undefined, { DeviceName: deviceName, ServerId: serverId })}`;
  const res = await apiFetchRaw(path);
  return res.blob();
};

const getItemBackdrop = async (serverId?: string, id?: string, width = 800, quality = 100, blur = 0): Promise<Blob> => {
  const path = `/Proxy/Images/Items/Backdrop${await buildQuery(undefined, { Id: id, Width: width, Quality: quality, Blur: blur, ServerId: serverId })}`;
  const res = await apiFetchRaw(path);
  return res.blob();
};

const getItemPrimary = async (serverId?: string, id?: string, width = 800, quality = 100, blur = 0): Promise<Blob> => {
  const path = `/Proxy/Images/Items/Primary${await buildQuery(undefined, { Id: id, Width: width, Quality: quality, Blur: blur, ServerId: serverId })}`;
  const res = await apiFetchRaw(path);
  return res.blob();
};

const getUserPrimary = async (serverId?: string, id?: string, width = 800, quality = 100, blur = 0): Promise<Blob> => {
  const path = `/Proxy/Images/User/Primary${await buildQuery(undefined, { Id: id, Width: width, Quality: quality, Blur: blur, ServerId: serverId })}`;
  const res = await apiFetchRaw(path);
  return res.blob();
};

// Stats endpoints (common pattern)
const getItemStats = async (
  params?: {
    days?: number;
  },
  gridify?: IGridifyQuery,
) => apiFetch<PagingResponse<ItemsWithStats>>(`/Stats/ItemStats${await buildQuery(gridify, params as Record<string, any>)}`);

const getMostPopularItems = async (
  params?: {
    days?: number;
  },
  gridify?: IGridifyQuery,
) =>
  apiFetch<PagingResponse<ItemsWithStats>>(`/Stats/MostPopularItems${await buildQuery(gridify, params as Record<string, any>)}`);

const getLibraryStats = async (
  params?: {
    days?: number;
  },
  gridify?: IGridifyQuery,
) =>
  apiFetch<PagingResponse<LibrariesWithStats>>(`/Stats/LibraryStats${await buildQuery(gridify, params as Record<string, any>)}`);

const getMostUsedClients = async (
  params?: {
    days?: number;
  },
  gridify?: IGridifyQuery,
) =>
  apiFetch<PagingResponse<MostUsedClients>>(`/Stats/MostUsedClients${await buildQuery(gridify, params as Record<string, any>)}`);

const getUserStats = async (
  params?: {
    days?: number;
  },
  gridify?: IGridifyQuery,
) => apiFetch<PagingResponse<UserStats>>(`/Stats/UserStats${await buildQuery(gridify, params as Record<string, any>)}`);

const getTranscodeStats = async (
  params?: {
    days?: number;
  },
  gridify?: IGridifyQuery,
) => apiFetch<PagingResponse<TranscodeStats>>(`/Stats/TranscodeStats${await buildQuery(gridify, params as Record<string, any>)}`);

const getTranscodeReasonStats = async (
  params?: {
    days?: number;
  },
  gridify?: IGridifyQuery,
) => apiFetch<PagingResponse<TranscodeStats>>(`/Stats/TranscodeReasonStats${await buildQuery(gridify, params as Record<string, any>)}`);

const getTranscodeDeviceStats = async (
  params?: {
    days?: number;
  },
  gridify?: IGridifyQuery,
) => apiFetch<PagingResponse<TranscodeStats>>(`/Stats/TranscodeDeviceStats${await buildQuery(gridify, params as Record<string, any>)}`);

const getStatTrends = async (gridify?: IGridifyQuery, params?: { metric?: StatMetric }) =>
  apiFetch<ChartStats[]>(`/Stats/StatTrends${await buildQuery(gridify, params as Record<string, any>)}`);

const getLibrarySizeTrends = async (gridify?: IGridifyQuery, params?: { interval?: TrendInterval }) =>
  apiFetch<ChartStats[]>(`/Stats/LibrarySizeTrends${await buildQuery(gridify, params as Record<string, any>)}`);

const getGenreStats = async (gridify?: IGridifyQuery) => apiFetch<GenreStats[]>(`/Stats/GenreStats${await buildQuery(gridify)}`);

const getCodecStats = async (gridify?: IGridifyQuery) =>
  apiFetch<CountModelWithSize[]>(`/Stats/CodecStats${await buildQuery(gridify)}`);

const getResolutionStats = async (gridify?: IGridifyQuery) =>
  apiFetch<CountModelWithSize[]>(`/Stats/ResolutionStats${await buildQuery(gridify)}`);

// History
const getSystemInfo = async (): Promise<SystemInfo> => apiFetch(`/System/Info`);

// Utils
const geolocateIp = async (ipAddress: string): Promise<GeolocationInfo> =>
  apiFetch<GeolocationInfo>(`/Utils/GeolocateIp${await buildQuery(undefined, { IpAddress: ipAddress }, false)}`);

// User data: JSON the signed-in user keeps under keys of their choosing. Keys here start with "jellystat-ui/".
const userDataPath = (key: string) => `/UserData/${key.split("/").map(encodeURIComponent).join("/")}`;

/** The stored value, or null when nothing is stored under key. */
const getUserData = async <T>(key: string): Promise<T | null> => {
  try {
    return await apiFetch<T>(userDataPath(key));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
};

const putUserData = (key: string, value: unknown): Promise<void> =>
  apiFetch<void>(userDataPath(key), { method: "PUT", body: JSON.stringify(value) });

const deleteUserData = async (key: string): Promise<void> => {
  try {
    await apiFetch<void>(userDataPath(key), { method: "DELETE" });
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 404)) throw err;
  }
};

//Tasks
const startTask = async (task: TaskTypes) =>
  apiFetchRaw(`/Tasks/StartTask${await buildQuery(undefined, { task })}`)
    .then(() => true)
    .catch(() => false);

const updateTask = async (payload: TaskSettings): Promise<boolean> =>
  apiFetch<boolean>(`/Tasks/UpdateTask${await buildQuery()}`, { method: "POST", body: JSON.stringify(payload) });

const restoreTask = async (params: { FileName: string }) =>
  apiFetch(`/Tasks/RestoreTask${await buildQuery(undefined, params as Record<string, any>)}`);

const uploadBackup = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch(`/Tasks/UploadBackup`, { method: "POST", body: formData }, null);
};

// Fetches the backup as a binary blob and hands it to the browser as a file download.
const downloadBackup = async (params: { FileName: string }): Promise<boolean> => {
  const res = await apiFetchRaw(`/Tasks/DownloadBackup${await buildQuery(undefined, params as Record<string, any>)}`);
  const blob = await res.blob();
  if (typeof window === "undefined") return false;

  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = params.FileName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Give the browser a moment to start the download before releasing the blob
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return true;
};

const getGlobalTasks = async (): Promise<TaskSettings[]> => apiFetch<TaskSettings[]>(`/Tasks/GlobalTasks`);
const stopRunningTask = async (params: { Task: TaskTypes; ServerId: string | null }) =>
  apiFetchRaw(`/Tasks/StopTask${await buildQuery(undefined, params, false)}`)
    .then(() => true)
    .catch(() => false);

// Reports
const getReportCapabilities = (): Promise<ReportCapabilities> => apiFetch<ReportCapabilities>("/Reports/Capabilities");
const listReports = (): Promise<ReportSummary[]> => apiFetch<ReportSummary[]>("/Reports/List");
const getReportFonts = (): Promise<ReportFontFamily[]> => apiFetch<ReportFontFamily[]>("/Reports/Fonts");
const getReport = async (params: { Id: string }): Promise<ReportDetail> =>
  apiFetch<ReportDetail>(`/Reports/Get${await buildQuery(undefined, params, false)}`);
const validateReportImport = (payload: { content: string }): Promise<ReportImportResult> =>
  apiFetch<ReportImportResult>("/Reports/ValidateImport", {
    method: "POST",
    body: JSON.stringify({ ...payload, serverId: getServerId() }),
  });
const saveReport = (payload: SaveReport): Promise<ReportSummary> =>
  apiFetch<ReportSummary>("/Reports/Save", { method: "POST", body: JSON.stringify(payload) });
const duplicateReport = async (params: { Id: string }): Promise<ReportSummary> =>
  apiFetch<ReportSummary>(`/Reports/Duplicate${await buildQuery(undefined, params, false)}`, { method: "POST" });
const deleteReport = async (params: { Id: string }): Promise<void> =>
  apiFetch<void>(`/Reports/Delete${await buildQuery(undefined, params, false)}`, { method: "DELETE" });
const queryReportData = (payload: {
  dataSource: ReportDataSource;
  parameterDefinitions?: ReportParameter[];
  parameters?: Record<string, unknown>;
  maxRows?: number;
  timeZone?: string | null;
  /** The report's other data sources, which a combined source is built from. */
  dataSources?: ReportDataSource[];
}): Promise<ReportDataResult> =>
  apiFetch<ReportDataResult>("/Reports/Query", { method: "POST", body: JSON.stringify({ ...payload, serverId: getServerId() }) });
const previewReport = (payload: {
  definition: ReportDefinition;
  name?: string;
  parameters?: Record<string, unknown>;
  maxRows?: number;
}): Promise<ReportRenderModel> =>
  apiFetch<ReportRenderModel>("/Reports/Preview", {
    method: "POST",
    body: JSON.stringify({ ...payload, serverId: getServerId() }),
  });
const getReportParameterOptions = (payload: {
  reportId?: string;
  definition?: ReportDefinition;
  parameter: string;
  parameters?: Record<string, unknown>;
}): Promise<ReportParameterOption[]> =>
  apiFetch<ReportParameterOption[]>("/Reports/ParameterOptions", {
    method: "POST",
    body: JSON.stringify({ ...payload, serverId: getServerId() }),
  });
/** Server-side render in any format; json gives the render model, the rest a file. */
const renderReport = async (payload: ReportRenderRequest, download = false): Promise<Blob> => {
  const res = await apiFetchRaw(`/Reports/Render${download ? "?Download=true" : ""}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serverId: getServerId(), ...payload }),
  });
  return res.blob();
};
const renderReportModel = async (payload: Omit<ReportRenderRequest, "format">): Promise<ReportRenderModel> =>
  JSON.parse(await (await renderReport({ ...payload, format: "json" })).text()) as ReportRenderModel;
const listReportSchedules = async (params: { ReportId?: string }): Promise<ReportSchedule[]> =>
  apiFetch<ReportSchedule[]>(`/Reports/Schedules${await buildQuery(undefined, params, false)}`);
const saveReportSchedule = (payload: ReportSchedule): Promise<ReportSchedule> =>
  apiFetch<ReportSchedule>("/Reports/Schedules/Save", { method: "POST", body: JSON.stringify(payload) });
const deleteReportSchedule = async (params: { Id: string }): Promise<void> =>
  apiFetch<void>(`/Reports/Schedules/Delete${await buildQuery(undefined, params, false)}`, { method: "DELETE" });
const runReportSchedule = async (params: { Id: string }): Promise<ReportDeliveryResult> =>
  apiFetch<ReportDeliveryResult>(`/Reports/Schedules/Run${await buildQuery(undefined, params, false)}`, { method: "POST" });
const deliverReport = (payload: ReportDeliverRequest): Promise<ReportDeliveryResult> =>
  apiFetch<ReportDeliveryResult>("/Reports/Deliver", {
    method: "POST",
    body: JSON.stringify({ serverId: getServerId(), ...payload }),
  });

// Event webhooks
const getWebhookEvents = (): Promise<WebhookEventInfo[]> => apiFetch<WebhookEventInfo[]>("/Webhooks/Events");
const listWebhooks = (): Promise<EventWebhook[]> => apiFetch<EventWebhook[]>("/Webhooks/List");
const saveWebhook = (payload: EventWebhook): Promise<EventWebhook> =>
  apiFetch<EventWebhook>("/Webhooks/Save", { method: "POST", body: JSON.stringify(payload) });
const deleteWebhook = async (params: { Id: string }): Promise<void> =>
  apiFetch<void>(`/Webhooks/Delete${await buildQuery(undefined, params, false)}`, { method: "DELETE" });
/** Sends a sample of the event (or a plain test message without one) right away. */
const testWebhook = async (params: { Id: string; Event?: WebhookEvents }): Promise<WebhookDeliveryResult> =>
  apiFetch<WebhookDeliveryResult>(`/Webhooks/Test${await buildQuery(undefined, params, false)}`, { method: "POST" });

// Grouped exports by parent path
export const Api = {
  addServer,
  deleteServer,
  getRecentlyAdded,
  trackedUsers: { get: getTrackedUsers, post: postTrackedUsers },
  trackedLibraries: { get: getTrackedLibraries, post: postTrackedLibraries },
  getUsers,
  getLocalUsers,
  getLibraries,
  getLibraryItems,
  getMatchingItems,
  // insertActivity,
  setLocalUserServer,
  toggleAllowRemoteAuth,
  getTaskLogs,
  getBackups,
  deleteBackups,
  deleteArchived,
  getVersion,
  checkForUpdates,
  updateUI,
};

export const Stats = {
  getItemStats,
  getMostPopularItems,
  getLibraryStats,
  getMostUsedClients,
  getUserStats,
  getTranscodeStats,
  getTranscodeReasonStats,
  getTranscodeDeviceStats,
  getStatTrends,
  getLibrarySizeTrends,
  getGenreStats,
  getCodecStats,
  getResolutionStats,
};

export const History = {
  activity: { get: getHistoryActivity, delete: deleteHistoryActivity },
  timeline: getTimeline,
  getUnlinkedActivity,
  deleteUnlinkedActivity,
  migrateActivity,
};

export const Auth = {
  login,
  getConfig,
  updateUser,
  createUser,
  deleteUser,
  refreshToken,
};

export const ApiKeys = {
  list: getApiKeys,
  create: createApiKey,
  delete: deleteApiKey,
};

export const Reports = {
  capabilities: getReportCapabilities,
  fonts: getReportFonts,
  list: listReports,
  get: getReport,
  save: saveReport,
  validateImport: validateReportImport,
  duplicate: duplicateReport,
  delete: deleteReport,
  query: queryReportData,
  preview: previewReport,
  parameterOptions: getReportParameterOptions,
  render: renderReport,
  renderModel: renderReportModel,
  deliver: deliverReport,
  schedules: {
    list: listReportSchedules,
    save: saveReportSchedule,
    delete: deleteReportSchedule,
    run: runReportSchedule,
  },
};

export const Webhooks = {
  events: getWebhookEvents,
  list: listWebhooks,
  save: saveWebhook,
  delete: deleteWebhook,
  test: testWebhook,
};

export const Proxy = {
  devices: getProxyDeviceImage,
  items: { getItemBackdrop, getItemPrimary },
  user: { getUserPrimary },
};

export const System = {
  getSystemInfo,
};

export const Utils = {
  geolocateIp,
};

export const UserData = {
  get: getUserData,
  put: putUserData,
  delete: deleteUserData,
};

export const Tasks = {
  startTask,
  updateTask,
  restoreTask,
  uploadBackup,
  downloadBackup,
  getGlobalTasks,
  stopRunningTask,
};

export default {
  API_BASE,
  getServerId,
  // apiFetch,
  // apiFetchRaw,
  Api,
  Stats,
  History,
  Auth,
  ApiKeys,
  Reports,
  Webhooks,
  Proxy,
  System,
  UserData,
  Tasks,
  Utils,
  ApiError,
  // keep individual exports for backward compatibility
  //   getConfig,
  //   addServer,
  //   getRecentlyAdded,
  //   getTrackedUsers,
  //   postTrackedUsers,
  //   getTrackedLibraries,
  //   postTrackedLibraries,
  //   getUsers,
  //   getLibraries,
  //   getLibraryItems,
  //   insertActivity,
  //   login,
  //   updateUser,
  //   createUser,
  //   getHistoryActivity,
  //   deleteHistoryActivity,
  //   getProxyDeviceImage,
  //   getItemBackdrop,
  //   getItemPrimary,
  //   getUserPrimary,
  //   getItemStats,
  //   getMostPopularItems,
  //   getLibraryStats,
  //   getMostUsedClients,
  //   getUserStats,
  //   getTranscodeStats,
};
