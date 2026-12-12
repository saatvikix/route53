export const recordTypes = ["A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA", "DS", "HTTPS", "NAPTR", "SOA", "SPF", "SSHFP", "SVCB", "TLSA"] as const;
export type RecordType = typeof recordTypes[number];

export const policies = {
  simple: "Simple", weighted: "Weighted", latency: "Latency", failover: "Failover",
  geolocation: "Geolocation", geoproximity: "Geoproximity", multivalue: "Multivalue",
  "ip-based": "IP-based", az_affinity: "Availability Zone affinity",
} as const;
export type RoutingPolicy = keyof typeof policies;

export interface RecordInput {
  record_name: string;
  record_type: RecordType;
  routing_policy: RoutingPolicy;
  differentiator: string | null;
  routing_config: Record<string, unknown> | null;
  is_alias: boolean;
  values: string[] | null;
  ttl: number | null;
  alias_endpoint_type: string | null;
  alias_region: string | null;
  alias_target: string | null;
  health_check_id: string | null;
  evaluate_target_health: boolean | null;
}
export interface RecordCreate extends RecordInput {
  is_protected: boolean;
  protection_comment: string | null;
}
export interface DnsRecord extends RecordCreate {
  id: string;
  hosted_zone_id: string;
  created_at: string;
  updated_at: string;
}
export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
