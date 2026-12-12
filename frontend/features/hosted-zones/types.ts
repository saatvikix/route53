export type ZoneType = "public" | "private";
export type ZoneTier = "standard" | "advanced";
export interface Tag { key: string; value: string }
export interface Zone {
  id: string;
  domain_name: string;
  description: string | null;
  zone_type: ZoneType;
  tier: ZoneTier;
  created_by: string;
  record_count: number;
  created_at: string;
  updated_at: string;
}
export interface ZoneDetail extends Zone {
  name_servers: string[];
  query_log_enabled: boolean;
  query_log_destination: string | null;
  change_history_enabled: boolean;
  tags: (Tag & { id: string; hosted_zone_id: string })[];
}
export interface ZoneList {
  items: Zone[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
export type NewZone = Pick<Zone, "domain_name" | "description" | "zone_type" | "tier"> & { tags: Tag[] };
export type ZoneUpdate = Partial<Pick<ZoneDetail, "description" | "tier" | "change_history_enabled">>;
