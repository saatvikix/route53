import { mutate, request } from "@/lib/api";
import { zoneApi, zonePath } from "@/features/hosted-zones/api";
import type { DnsRecord, PageResult, RecordCreate, RecordInput } from "./types";

const records = (zoneId: string) => zoneApi(zoneId) + "/records";
const record = (zoneId: string, id: string) => records(zoneId) + "/" + encodeURIComponent(id);
export const recordFormPath = (zoneId: string, id?: string) => zonePath(zoneId) + "/records/" + (id ? encodeURIComponent(id) + "/edit" : "create");
export const listRecords = (zoneId: string, query: URLSearchParams, signal: AbortSignal) =>
  request<PageResult<DnsRecord>>(records(zoneId) + "?" + query, { signal });
export const getRecord = (zoneId: string, id: string, signal: AbortSignal) =>
  request<DnsRecord>(record(zoneId, id), { signal });
export const createRecords = (zoneId: string, entries: RecordCreate[]) =>
  entries.length === 1
    ? mutate<DnsRecord>(records(zoneId), { method: "POST", body: JSON.stringify(entries[0]) })
    : mutate<DnsRecord[]>(records(zoneId) + "/batch", { method: "POST", body: JSON.stringify({ records: entries }) });
export const updateRecord = (zoneId: string, id: string, data: RecordInput) =>
  mutate<DnsRecord>(record(zoneId, id), { method: "PATCH", body: JSON.stringify(data) });
export const setProtection = (zoneId: string, id: string, is_protected: boolean, protection_comment?: string) =>
  mutate<DnsRecord>(record(zoneId, id) + "/protection", { method: "PATCH", body: JSON.stringify({ is_protected, protection_comment }) });
export const deleteRecord = (zoneId: string, id: string) =>
  mutate<void>(record(zoneId, id), { method: "DELETE" });
