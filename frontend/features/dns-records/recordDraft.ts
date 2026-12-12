import type { DnsRecord, RecordInput, RecordType, RoutingPolicy } from "./types";

type ConfigField = { key: string; label: string; number?: boolean };
export const configFields: Partial<Record<RoutingPolicy, ConfigField[]>> = {
  latency: [{ key: "region", label: "AWS region" }],
  geolocation: [
    { key: "continent", label: "Continent code" },
    { key: "country", label: "Country code" },
    { key: "subdivision", label: "Subdivision code" },
  ],
  geoproximity: [
    { key: "region", label: "Region" },
    { key: "latitude", label: "Latitude", number: true },
    { key: "longitude", label: "Longitude", number: true },
    { key: "bias", label: "Bias", number: true },
  ],
  "ip-based": [
    { key: "cidr_collection", label: "CIDR collection" },
    { key: "cidr_location", label: "CIDR location" },
  ],
  az_affinity: [{ key: "availability_zone", label: "Availability Zone" }],
};

export interface RecordDraft {
  id: number;
  name: string;
  type: RecordType;
  policy: RoutingPolicy;
  identifier: string;
  config: Record<string, unknown>;
  configValues: Record<string, string>;
  alias: boolean;
  values: string;
  ttl: string;
  endpoint: string;
  region: string;
  target: string;
  evaluate: boolean;
  health: string;
  protect: boolean;
  comment: string;
}

export function relativeName(name: string, domain: string) {
  const normalized = name.trim().toLowerCase().replace(/\.+$/, "");
  if (!normalized || normalized === "@" || normalized === domain) return "";
  return normalized.endsWith("." + domain) ? normalized.slice(0, -(domain.length + 1)) : normalized;
}

export function makeRecordDraft(id: number, domain: string, record?: DnsRecord): RecordDraft {
  const config = record?.routing_config ?? {};
  return {
    id,
    name: relativeName(record?.record_name ?? "", domain),
    type: record?.record_type ?? "A",
    policy: record?.routing_policy ?? "simple",
    identifier: record?.differentiator ?? "",
    config,
    configValues: {
      weight: "70",
      role: "PRIMARY",
      ...Object.fromEntries(Object.entries(config).map(([key, value]) => [key, String(value ?? "")])),
    },
    alias: record?.is_alias ?? false,
    values: record?.values?.join("\n") ?? "",
    ttl: String(record?.ttl ?? 300),
    endpoint: record?.alias_endpoint_type ?? "",
    region: record?.alias_region ?? "",
    target: record?.alias_target ?? "",
    evaluate: record?.evaluate_target_health ?? false,
    health: record?.health_check_id ?? "",
    protect: record?.is_protected ?? false,
    comment: record?.protection_comment ?? "",
  };
}

export function toRecordInput(draft: RecordDraft): RecordInput {
  const { id, policy, configValues, alias } = draft;
  const configuration = { ...draft.config };
  if (policy === "weighted") {
    const weight = Number(configValues.weight);
    if (!configValues.weight?.trim() || !Number.isInteger(weight) || weight < 0 || weight > 255) {
      throw new Error(`Record ${id}: enter a weight from 0 to 255.`);
    }
    configuration.weight = weight;
  } else if (policy === "failover") {
    configuration.role = configValues.role;
  } else {
    for (const { key, label, number } of configFields[policy] ?? []) {
      const value = configValues[key]?.trim();
      if (value) {
        if (number && !Number.isFinite(Number(value))) {
          throw new Error(`Record ${id}: enter a number for ${label}.`);
        }
        configuration[key] = number ? Number(value) : value;
      } else {
        delete configuration[key];
      }
    }
  }
  const ttl = draft.ttl.trim() ? Number(draft.ttl) : null;
  if (!alias && ttl !== null && (!Number.isSafeInteger(ttl) || ttl < 0)) {
    throw new Error(`Record ${id}: enter a non-negative whole number for TTL.`);
  }
  return {
    // Preserve absolute-name syntax for the zone-aware backend normalizer.
    record_name: draft.name,
    record_type: draft.type,
    routing_policy: policy,
    differentiator: policy === "simple" ? null : draft.identifier.trim() || null,
    routing_config: policy === "simple" || !Object.keys(configuration).length ? null : configuration,
    is_alias: alias,
    values: alias ? null : draft.values.split(/\r?\n/).map(value => value.trim()).filter(Boolean),
    ttl: alias ? null : ttl,
    alias_endpoint_type: alias ? draft.endpoint.trim() || null : null,
    alias_region: alias ? draft.region.trim() || null : null,
    alias_target: alias ? draft.target.trim() || null : null,
    evaluate_target_health: alias ? draft.evaluate : null,
    health_check_id: draft.health.trim() || null,
  };
}

