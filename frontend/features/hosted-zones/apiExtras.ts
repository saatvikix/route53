import { mutate, request } from "@/lib/api";
import type { PageResult } from "@/features/dns-records/types";
import { zoneApi } from "./api";
import type { ZoneDetail } from "./types";
export type ZoneTag = ZoneDetail["tags"][number];
export interface Change {
  id: string; hosted_zone_id: string; user_id: string;
  resource_type: string; resource_id: string; action: string; status: string | null;
  previous_state: Record<string, unknown> | null; new_state: Record<string, unknown> | null;
  created_at: string;
}
const tagsPath = (zoneId: string) => zoneApi(zoneId) + "/tags";
const tagPath = (zoneId: string, tagId: string) => tagsPath(zoneId) + "/" + encodeURIComponent(tagId);
export const listTags = (zoneId: string, signal: AbortSignal) => request<ZoneTag[]>(tagsPath(zoneId), { signal });
export const addTag = (zoneId: string, key: string, value: string) =>
  mutate<ZoneTag>(tagsPath(zoneId), { method: "POST", body: JSON.stringify({ key, value }) });
export const editTag = (zoneId: string, tagId: string, value: string) =>
  mutate<ZoneTag>(tagPath(zoneId, tagId), { method: "PATCH", body: JSON.stringify({ value }) });
export const removeTag = (zoneId: string, tagId: string) => mutate<void>(tagPath(zoneId, tagId), { method: "DELETE" });
export const listChanges = (zoneId: string, page: number, signal: AbortSignal) =>
  request<PageResult<Change>>(zoneApi(zoneId) + "/changes?" + new URLSearchParams({ page: String(page), page_size: "10" }), { signal });
