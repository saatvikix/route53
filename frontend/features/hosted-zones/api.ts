import type { NewZone, ZoneDetail, ZoneList, ZoneUpdate } from "./types";

const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
export const zonesPath = "/hosted-zones";
export const zonePath = (id: string) => zonesPath + "/" + encodeURIComponent(id);

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(base + "/api/zones" + path, {
      cache: "no-store",
      ...options,
      headers: options?.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new Error("Could not reach the Hosted Zones API. Check that the backend is running.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = Array.isArray(detail)
      ? detail.map(item => {
          const field = item.loc?.slice(1).join(".");
          return [field, item.msg].filter(Boolean).join(": ");
        }).join(" · ")
      : typeof detail === "string" ? detail : "";
    throw new Error(message || `Hosted Zones request failed (HTTP ${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export const listZones = (params: URLSearchParams, signal: AbortSignal) =>
  request<ZoneList>("?" + params, { signal });
export const getZone = (id: string, signal: AbortSignal) =>
  request<ZoneDetail>("/" + encodeURIComponent(id), { signal });
let revision = 0;
const listeners = new Set<() => void>();
export const zoneRevision = () => revision;
export function subscribeToZoneChanges(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
async function mutate<T>(path: string, options: RequestInit) {
  const data = await request<T>(path, options);
  revision++;
  listeners.forEach(listener => listener());
  return data;
}
export const createZone = (data: NewZone) =>
  mutate<ZoneDetail>("", { method: "POST", body: JSON.stringify(data) });
export const updateZone = (id: string, data: ZoneUpdate) =>
  mutate<ZoneDetail>("/" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify(data) });
export const deleteZone = (id: string) =>
  mutate<void>("/" + encodeURIComponent(id), { method: "DELETE" });
