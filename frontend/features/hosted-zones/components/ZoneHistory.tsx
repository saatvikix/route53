"use client";

import { useCallback, useState } from "react";
import { Alert, Box, Button, Header, Modal, Pagination, SpaceBetween, Table } from "@cloudscape-design/components";
import { listChanges, type Change } from "../apiExtras";
import { useZoneRequest } from "../useZoneRequest";
import styles from "./ZoneHistory.module.css";

function fieldName(key: string) {
  return key.replaceAll("_", " ").replace(/^./, char => char.toUpperCase());
}

function SnapshotValue({ value }: { value: unknown }) {
  if (value === undefined) return <>—</>;
  if (value === null) return <>Not set</>;
  if (typeof value === "boolean") return <>{value ? "Yes" : "No"}</>;
  if (Array.isArray(value)) return value.length ? <ul>{value.map((item, index) =>
    <li key={index}><SnapshotValue value={item} /></li>)}</ul> : <>None</>;
  if (typeof value === "object") return <dl>{Object.entries(value).map(([key, item]) =>
    <div key={key}><dt>{fieldName(key)}</dt><dd><SnapshotValue value={item} /></dd></div>)}</dl>;
  return <>{value === "" ? "Empty" : String(value)}</>;
}

export default function ZoneHistory({ zoneId }: { zoneId: string }) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Change>();
  const load = useCallback((signal: AbortSignal) => listChanges(zoneId, page, signal), [zoneId, page]);
  const { data, error, loading, refresh } = useZoneRequest(load);
  const pages = Math.max(1, data?.total_pages ?? page);

  const fields = selected ? [...new Set([
    ...Object.keys(selected.previous_state ?? {}),
    ...Object.keys(selected.new_state ?? {}),
  ])].map(key => {
    const before = selected.previous_state?.[key];
    const after = selected.new_state?.[key];
    return { key, before, after, changed: JSON.stringify(before) !== JSON.stringify(after) };
  }).sort((a, b) => Number(b.changed) - Number(a.changed)) : [];

  return <SpaceBetween size="m">
    {error && <Alert type="error" action={<Button onClick={refresh}>Retry</Button>}>{error}</Alert>}
    <Table items={data?.items ?? []} trackBy="id" loading={loading} loadingText="Loading history"
      header={<Header variant="h2" description="History records changes made while this zone is on Advanced. INSYNC is a simulated status. This console does not automatically expire history."
        actions={<Button iconName="refresh" ariaLabel="Refresh change history" onClick={refresh} />}>Change history</Header>}
      pagination={<Pagination currentPageIndex={Math.min(page, pages)} pagesCount={pages}
        onChange={({ detail }) => setPage(detail.currentPageIndex)} />}
      columnDefinitions={[
        { id: "time", header: "Created", cell: change => new Date(/Z$|[+-]\d\d:\d\d$/.test(change.created_at) ? change.created_at : change.created_at + "Z").toLocaleString() },
        { id: "type", header: "Resource type", cell: change => change.resource_type },
        { id: "resource", header: "Resource ID", cell: change => change.resource_id },
        { id: "action", header: "Action", cell: change => change.action },
        { id: "status", header: "Status", cell: change => change.status ?? "—" },
        { id: "details", header: "Details", cell: change => <Button onClick={() => setSelected(change)}>View details</Button> },
      ]}
      empty={<Box textAlign="center" padding="m">No changes to display.</Box>} />
    {selected && <Modal visible size="large" header={`${selected.action} · ${selected.resource_type}`} onDismiss={() => setSelected(undefined)}>
      <SpaceBetween size="s">
        {selected.action === "CREATE" && <Box>Resource created. There is no previous state.</Box>}
        {selected.action === "DELETE" && <Box>Resource deleted. There is no new state.</Box>}
        <Table variant="embedded" ariaLabels={{ tableLabel: "Change comparison" }} items={fields} trackBy="key" wrapLines
          columnDefinitions={[
            { id: "field", header: "Field", isRowHeader: true, cell: item => <>
              {fieldName(item.key)}{item.changed && <span className={styles.changed}>Changed</span>}
            </> },
            { id: "before", header: "Before", cell: item => <div className={styles.value} data-changed={item.changed}><SnapshotValue value={item.before} /></div> },
            { id: "after", header: "After", cell: item => <div className={styles.value} data-changed={item.changed}><SnapshotValue value={item.after} /></div> },
          ]} empty={<Box>No snapshot fields are available for this change.</Box>} />
      </SpaceBetween>
    </Modal>}
  </SpaceBetween>;
}
