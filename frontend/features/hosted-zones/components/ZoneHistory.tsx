"use client";

import { useCallback, useState } from "react";
import { Alert, Box, Button, ColumnLayout, Flashbar, Header, Modal, Pagination, SpaceBetween, Table } from "@cloudscape-design/components";
import { updateZone } from "../api";
import { listChanges, type Change } from "../apiExtras";
import { useZoneRequest } from "../useZoneRequest";

export default function ZoneHistory({ zoneId, enabled }: { zoneId: string; enabled: boolean }) {
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Change>();
  const load = useCallback((signal: AbortSignal) => listChanges(zoneId, page, signal), [zoneId, page]);
  const { data, error, loading, refresh } = useZoneRequest(load);
  const pages = Math.max(1, data?.total_pages ?? page);

  async function toggle() {
    setBusy(true);
    setFailure("");
    try {
      await updateZone(zoneId, { change_history_enabled: !enabled });
      setNotice(enabled ? "Change history disabled." : "Change history enabled.");
      setPage(1);
    } catch (error) { setFailure((error as Error).message); }
    finally { setBusy(false); }
  }

  return <SpaceBetween size="m">
    {notice && <Flashbar items={[{ type: "success", content: notice, dismissible: true, onDismiss: () => setNotice("") }]} />}
    {failure && <Alert type="error">{failure}</Alert>}
    {error && <Alert type="error" action={<Button onClick={refresh}>Retry</Button>}>{error}</Alert>}
    <Table items={data?.items ?? []} trackBy="id" loading={loading} loadingText="Loading history"
      header={<Header variant="h2" description="Changes made before history was enabled are unavailable. INSYNC is a simulated status."
        actions={<SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" ariaLabel="Refresh change history" onClick={refresh} />
          <Button variant={enabled ? "normal" : "primary"} disabled={loading} loading={busy} onClick={toggle}>{enabled ? "Disable history" : "Enable history"}</Button>
        </SpaceBetween>}>Change history · {enabled ? "Enabled" : "Disabled"}</Header>}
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
      <ColumnLayout columns={2}>
        {[["Before", selected.previous_state], ["After", selected.new_state]].map(([label, state]) =>
          <div key={String(label)}><Header variant="h3">{String(label)}</Header>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{state ? JSON.stringify(state, null, 2) : "—"}</pre></div>)}
      </ColumnLayout>
    </Modal>}
  </SpaceBetween>;
}
