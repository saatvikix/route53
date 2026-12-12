import { mutate, request } from "@/lib/api";
import type { NewZone, ZoneDetail, ZoneList, ZoneUpdate } from "./types";

export const zonesPath = "/hosted-zones";
export const zonePath = (id: string) => zonesPath + "/" + encodeURIComponent(id);
export const zonesApi = "/api/zones";
export const zoneApi = (id: string) => zonesApi + "/" + encodeURIComponent(id);
export const listZones = (params: URLSearchParams, signal: AbortSignal) =>
  request<ZoneList>(zonesApi + "?" + params, { signal });
export const getZone = (id: string, signal: AbortSignal) =>
  request<ZoneDetail>(zoneApi(id), { signal });
export const createZone = (data: NewZone) =>
  mutate<ZoneDetail>(zonesApi, { method: "POST", body: JSON.stringify(data) });
export const updateZone = (id: string, data: ZoneUpdate) =>
  mutate<ZoneDetail>(zoneApi(id), { method: "PATCH", body: JSON.stringify(data) });
export const deleteZone = (id: string) =>
  request<void>(zoneApi(id), { method: "DELETE" });
