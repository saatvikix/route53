"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, ColumnLayout, Container, ExpandableSection, Header, SpaceBetween, Spinner, Tabs } from "@cloudscape-design/components";
import Notifications from "@/components/Notifications";
import { BreadcrumbLabel } from "@/components/layout/Breadcrumbs/labels";
import { getZone, updateZone, zonePath, zonesPath } from "../../api";
import { useZoneRequest } from "../../useZoneRequest";
import type { ZoneDetail } from "../../types";
import DeleteZoneModal from "../DeleteZoneModal/DeleteZoneModal";
import HostedZoneForm from "../HostedZoneForm/HostedZoneForm";
import RecordTable from "@/features/dns-records/components/RecordTable";
import ZoneTags from "../ZoneTags";
import ZoneHistory from "../ZoneHistory";
import styles from "./HostedZoneDetails.module.css";

const advancedTabs = ["Accelerated recovery", "DNSSEC signing", "Change guardrails"];

function DetailsTabs({ zone, upgrade, upgrading }: { zone: ZoneDetail; upgrade: () => void; upgrading: boolean }) {
  return <Tabs tabs={[
    {
      id: "records",
      label: `Records (${zone.record_count})`,
      content: <RecordTable zoneId={zone.id} domain={zone.domain_name} />,
    },
    ...advancedTabs.map(label => ({
      id: label,
      label,
      content: <Container header={<Header variant="h2">{label}</Header>}>
        {`${label} is unavailable in this console.`}
      </Container>,
    })),
    { id: "history", label: "Change history", content: zone.tier === "advanced" ? <ZoneHistory zoneId={zone.id} />
      : <Alert type="info" header="Change history is an Advanced feature"
        action={<Button loading={upgrading} onClick={upgrade}>Upgrade to advanced</Button>}>
        Change history starts automatically when you upgrade. Changes made on Standard are not recorded.
      </Alert> },
    { id: "protected", label: "Record protections", content: <RecordTable zoneId={zone.id} domain={zone.domain_name} protectedOnly /> },
    { id: "tags", label: `Hosted zone tags (${zone.tags.length})`, content: <ZoneTags zoneId={zone.id} /> },
  ]} />;
}

function Details({ zone, result }: { zone: ZoneDetail; result?: string }) {
  const router = useRouter();
  const path = zonePath(zone.id);
  const [deleting, setDeleting] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [tierNotice, setTierNotice] = useState(false);
  const notices: Record<string, string> = {
    created: "Hosted zone created.", updated: "Hosted zone updated.",
    "record-updated": "Record updated.", "records-created": "Records created.",
  };
  const success = tierNotice ? "Hosted zone tier updated." : notices[result ?? ""];

  async function changeTier() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await updateZone(zone.id, { tier: zone.tier === "standard" ? "advanced" : "standard" });
      setTierNotice(true);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  function field(label: string, value: React.ReactNode) {
    return <div><Box variant="awsui-key-label">{label}</Box>{value || "—"}</div>;
  }

  return <SpaceBetween size="l">
    {success && <Notifications items={[{ type: "success", content: success, dismissible: true, onDismiss: () => {
      setTierNotice(false);
      if (result) router.replace(path);
    } }]} />}
    {error && <Alert type="error" header="Could not change tier">{error}</Alert>}
    <Header variant="h1" actions={<SpaceBetween direction="horizontal" size="xs">
      <Button loading={pending} onClick={changeTier}>{zone.tier === "standard" ? "Upgrade to advanced" : "Change to standard tier"}</Button>
      <Button disabled={pending} onClick={() => setDeleting(true)}>Delete zone</Button>
    </SpaceBetween>}><span className={styles.title}>{zone.domain_name}
      <span className={styles.badge} data-advanced={zone.tier === "advanced"}>{zone.tier === "standard" ? "Standard" : "Advanced"}</span>
      <span className={styles.badge}>{zone.zone_type === "public" ? "Public" : "Private"}</span>
    </span></Header>
    <ExpandableSection variant="container" headerText="Hosted zone details"
      headerActions={<Button onClick={() => router.push(path + "/edit")}>Edit hosted zone</Button>}>
      <ColumnLayout columns={3} variant="text-grid">
        <SpaceBetween size="s">
          {field("Hosted zone name", zone.domain_name)}
          {field("Hosted zone ID", zone.id)}
          {field("Description", zone.description)}
        </SpaceBetween>
        <SpaceBetween size="s">
          {field("Type", zone.zone_type === "public" ? "Public hosted zone" : "Private hosted zone")}
          {field("Record count", String(zone.record_count))}
          {field("Tier", zone.tier === "standard" ? "Standard" : "Advanced")}
          {field("Query logging", zone.query_log_enabled ? zone.query_log_destination || "Enabled" : "Disabled")}
          {field("Change history", zone.change_history_enabled ? "Enabled" : "Disabled")}
        </SpaceBetween>
        {field("Name servers", zone.name_servers.length ? zone.name_servers.map(name => <div key={name}>{name}</div>) : null)}
      </ColumnLayout>
    </ExpandableSection>
    <DetailsTabs zone={zone} upgrade={changeTier} upgrading={pending} />
    {deleting && <DeleteZoneModal zone={zone} close={() => setDeleting(false)} onDeleted={() => router.push(zonesPath + "?result=deleted")} />}
  </SpaceBetween>;
}

export default function HostedZoneDetails({ zoneId, edit = false, result }: { zoneId: string; edit?: boolean; result?: string }) {
  const load = useCallback((signal: AbortSignal) => getZone(zoneId, signal), [zoneId]);
  const { data, loading, error, refresh } = useZoneRequest(load);
  if (loading && !data) return <div role="status"><Spinner /> Loading hosted zone</div>;
  if (!data) return <Alert type="error" header="Could not load hosted zone" action={<Button onClick={refresh}>Retry</Button>}>{error}</Alert>;
  return <>
    <BreadcrumbLabel href={zonePath(zoneId)} text={data.domain_name} />
    {edit ? <HostedZoneForm zone={data} /> : <Details zone={data} result={result} />}
  </>;
}
