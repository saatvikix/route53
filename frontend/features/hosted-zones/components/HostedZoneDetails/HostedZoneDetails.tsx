"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Badge, Box, Button, ColumnLayout, Container, ExpandableSection, Flashbar, Header, SpaceBetween, Spinner, Table, Tabs } from "@cloudscape-design/components";
import { BreadcrumbLabel } from "@/components/layout/Breadcrumbs/labels";
import { getZone, updateZone, zonePath, zonesPath } from "../../api";
import { useZoneRequest } from "../../useZoneRequest";
import type { ZoneDetail } from "../../types";
import DeleteZoneModal from "../DeleteZoneModal/DeleteZoneModal";
import HostedZoneForm from "../HostedZoneForm/HostedZoneForm";

const advancedTabs = ["Accelerated recovery", "DNSSEC signing", "Change guardrails", "Change history", "Record protections"];

function DetailsTabs({ zone }: { zone: ZoneDetail }) {
  return <Tabs tabs={[
    {
      id: "records",
      label: `Records (${zone.record_count})`,
      content: <Table
        header={<Header variant="h2">Records</Header>}
        items={[]}
        columnDefinitions={["Record name", "Type", "Routing policy", "Alias", "Value / route traffic to", "TTL", "Protection"].map(header => ({
          id: header, header, cell: () => null,
        }))}
        empty={<Box textAlign="center" padding="l">DNS record management will be available when the Records API is connected.</Box>}
      />,
    },
    ...advancedTabs.map(label => ({
      id: label,
      label,
      content: <Container header={<Header variant="h2">{label}</Header>}>
        {label === "Change history" ? `Change history is ${zone.change_history_enabled ? "enabled" : "disabled"}. History entries are unavailable.` : `${label} is unavailable in this console.`}
      </Container>,
    })),
    {
      id: "tags",
      label: `Hosted zone tags (${zone.tags.length})`,
      content: <Table items={zone.tags} trackBy="id" header={<Header variant="h2">Tags</Header>}
        columnDefinitions={[
          { id: "key", header: "Key", cell: tag => tag.key, isRowHeader: true },
          { id: "value", header: "Value", cell: tag => tag.value || "—" },
        ]}
        empty={<Box textAlign="center" padding="l">No tags</Box>}
      />,
    },
  ]} />;
}

function Details({ zone, result }: { zone: ZoneDetail; result?: string }) {
  const router = useRouter();
  const path = zonePath(zone.id);
  const [deleting, setDeleting] = useState(false);
  const [updated, setUpdated] = useState<ZoneDetail>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [tierNotice, setTierNotice] = useState(false);
  const current = updated ?? zone;
  const success = tierNotice ? "Hosted zone tier updated." : result === "created" ? "Hosted zone created." : result === "updated" ? "Hosted zone updated." : "";

  async function changeTier() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      setUpdated(await updateZone(zone.id, { tier: current.tier === "standard" ? "advanced" : "standard" }));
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
    {success && <Flashbar items={[{ type: "success", content: success, dismissible: true, onDismiss: () => {
      setTierNotice(false);
      if (result) router.replace(path);
    } }]} />}
    {error && <Alert type="error" header="Could not change tier">{error}</Alert>}
    <Header variant="h1" description={<>
      <Badge color="blue">{current.tier === "standard" ? "Standard" : "Advanced"}</Badge>
      {" "}
      <Badge>{current.zone_type === "public" ? "Public" : "Private"}</Badge>
    </>} actions={<SpaceBetween direction="horizontal" size="xs">
      <Button loading={pending} onClick={changeTier}>{current.tier === "standard" ? "Upgrade to advanced" : "Change to standard tier"}</Button>
      <Button disabled={pending} onClick={() => setDeleting(true)}>Delete zone</Button>
    </SpaceBetween>}>{zone.domain_name}</Header>
    <ExpandableSection variant="container" headerText="Hosted zone details"
      headerActions={<Button onClick={() => router.push(path + "/edit")}>Edit hosted zone</Button>}>
      <ColumnLayout columns={3} variant="text-grid">
        <SpaceBetween size="s">
          {field("Hosted zone name", zone.domain_name)}
          {field("Hosted zone ID", zone.id)}
          {field("Description", zone.description)}
        </SpaceBetween>
        <SpaceBetween size="s">
          {field("Type", current.zone_type === "public" ? "Public hosted zone" : "Private hosted zone")}
          {field("Record count", String(zone.record_count))}
          {field("Tier", current.tier === "standard" ? "Standard" : "Advanced")}
          {field("Query logging", zone.query_log_enabled ? zone.query_log_destination || "Enabled" : "Disabled")}
          {field("Change history", zone.change_history_enabled ? "Enabled" : "Disabled")}
        </SpaceBetween>
        {field("Name servers", zone.name_servers.length ? zone.name_servers.map(name => <div key={name}>{name}</div>) : null)}
      </ColumnLayout>
    </ExpandableSection>
    <DetailsTabs zone={zone} />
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
