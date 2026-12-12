"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, ButtonDropdown, CollectionPreferences, Header, Pagination, Select, SpaceBetween, Table, TextFilter } from "@cloudscape-design/components";
import Notifications from "@/components/Notifications";
import { getZone, listZones, zonePath, zonesPath } from "../../api";
import type { Zone, ZoneType } from "../../types";
import { useZoneRequest } from "../../useZoneRequest";
import DeleteZoneModal from "../DeleteZoneModal/DeleteZoneModal";
import styles from "./HostedZonesTable.module.css";
import { PanelFields, useContextPanel } from "@/components/layout/ConsoleLayout/ContextPanel";

const typeOptions = [
  { value: "", label: "All types" },
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
];
const pageSizes = [10, 20, 50].map(size => ({ value: size, label: `${size} zones per page` }));

function ZonePanel({ zoneId }: { zoneId: string }) {
  const load = useCallback((signal: AbortSignal) => getZone(zoneId, signal), [zoneId]);
  const { data: zone, error, refresh } = useZoneRequest(load);
  return <>
    <Header variant="h2">Hosted zone details</Header>
    {error ? <Alert type="error" action={<Button onClick={refresh}>Retry</Button>}>{error}</Alert>
      : !zone ? <p role="status">Loading hosted zone…</p>
      : <PanelFields fields={[
        ["Hosted zone name", <Link key={zone.id} className={styles.resourceLink} href={zonePath(zone.id)}>{zone.domain_name}</Link>],
        ["Hosted zone ID", zone.id], ["Description", zone.description || null],
        ["Query log", zone.query_log_enabled ? zone.query_log_destination || "Enabled" : "Disabled"],
        ["Type", zone.zone_type === "public" ? "Public hosted zone" : "Private hosted zone"],
        ["Record count", zone.record_count],
        ["Name servers", zone.name_servers.length ? zone.name_servers.map(name => <div key={name}>{name}</div>) : null],
      ]} />}
  </>;
}

export default function HostedZonesTable({ deleted }: { deleted: boolean }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState<ZoneType | "">("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState("10");
  const [selectedIds, setSelected] = useState<string[]>([]);
  const { openPanel, renderPanel } = useContextPanel();
  const [deleting, setDeleting] = useState<Zone>();
  const [deletedHere, setDeletedHere] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(input);
      setPage(1);
      setSelected([]);
    }, 250);
    return () => clearTimeout(timer);
  }, [input]);

  const load = useCallback((signal: AbortSignal) => {
    const params = new URLSearchParams({ page: String(page), page_size: size, search });
    if (type) params.set("zone_type", type);
    return listZones(params, signal);
  }, [page, size, search, type]);
  const { data, error, loading, refresh } = useZoneRequest(load);
  const selectedItems = data?.items.filter(zone => selectedIds.includes(zone.id)) ?? [];
  const selection = !loading && selectedItems.length === 1 ? selectedItems[0] : undefined;
  const singleId = selectedItems.length === 1 ? selectedItems[0].id : undefined;
  const create = () => router.push(zonesPath + "/create");
  const lastPage = Math.max(1, data?.total_pages ?? page);

  return (
    <SpaceBetween size="m">
      {(deleted || deletedHere) && <Notifications items={[{
        type: "success", content: "Hosted zone deleted.", dismissible: true,
        onDismiss: () => { setDeletedHere(false); if (deleted) router.replace(zonesPath); },
      }]} />}
      {error && <Alert type="error" header="Could not load hosted zones">{error}</Alert>}
      <Table<Zone>
        variant="borderless"
        header={<Header variant="h1" counter={data ? `(${selectedItems.length ? selectedItems.length + "/" : ""}${data.total})` : undefined}
          description="Search by domain name, description, or hosted zone ID. Use the type filter to narrow results." actions={
          <div className={styles.actions}>
            <Button iconName="refresh" ariaLabel="Refresh hosted zones" onClick={refresh} />
            <Button disabled={!selection} onClick={() => selection && router.push(zonePath(selection.id))}>View details</Button>
            <Button disabled={!selection} onClick={() => selection && router.push(zonePath(selection.id) + "/edit")}>Edit</Button>
            <ButtonDropdown disabled={!selection} items={[{ id: "tier", text: "Change tier" }]}
              onItemClick={() => selection && router.push(zonePath(selection.id) + "/edit#tier")}>Manage tier</ButtonDropdown>
            <Button disabled={!selection} onClick={() => setDeleting(selection)}>Delete</Button>
            <Button variant="primary" onClick={create}>Create hosted zone</Button>
          </div>
        }>Hosted zones</Header>}
        filter={<div className={styles.filters}>
          <TextFilter filteringText={input} filteringAriaLabel="Search hosted zones"
            filteringPlaceholder="Search by domain, description, or ID" onChange={({ detail }) => setInput(detail.filteringText)} />
          <Select ariaLabel="Filter by zone type" options={typeOptions}
            selectedOption={typeOptions.find(option => option.value === type) ?? typeOptions[0]}
            onChange={({ detail }) => { setType(detail.selectedOption.value as ZoneType | ""); setPage(1); setSelected([]); }} />
        </div>}
        pagination={<Pagination ariaLabels={{ nextPageLabel: "Next page", previousPageLabel: "Previous page", pageLabel: n => `Page ${n}` }}
          currentPageIndex={Math.min(page, lastPage)} pagesCount={lastPage}
          onChange={({ detail }) => { setPage(detail.currentPageIndex); setSelected([]); }} />}
        preferences={<CollectionPreferences title="Table preferences" confirmLabel="Apply" cancelLabel="Cancel"
          preferences={{ pageSize: Number(size) }}
          pageSizePreference={{ title: "Page size", options: pageSizes }}
          onConfirm={({ detail }) => { setSize(String(detail.pageSize ?? 10)); setPage(1); setSelected([]); }} />}
        items={data?.items ?? []} trackBy="id" loading={loading} loadingText="Loading hosted zones"
        selectionType="multi" selectedItems={selectedItems}
        ariaLabels={{ allItemsSelectionLabel: ({ selectedItems }) => selectedItems.length && selectedItems.length === data?.items.length
          ? "Deselect all hosted zones on this page" : "Select all hosted zones on this page",
          itemSelectionLabel: (_, zone) => `Select ${zone.domain_name}`, selectionGroupLabel: "Hosted zone selection" }}
        onSelectionChange={({ detail }) => {
          setSelected(detail.selectedItems.map(zone => zone.id));
          if (detail.selectedItems.length) openPanel();
        }}
        columnDefinitions={[
          { id: "name", header: "Hosted zone name", minWidth: 190, cell: zone => <Link className={styles.resourceLink} href={zonePath(zone.id)}>{zone.domain_name}</Link>, isRowHeader: true },
          { id: "tier", header: "Tier", cell: zone => zone.tier === "advanced" ? "Advanced" : "Standard" },
          { id: "type", header: "Type", cell: zone => zone.zone_type === "public" ? "Public" : "Private" },
          { id: "creator", header: "Created by", cell: zone => zone.created_by },
          { id: "records", header: "Record count", cell: zone => zone.record_count },
          { id: "description", header: "Description", minWidth: 170, cell: zone => zone.description || "—" },
          { id: "id", header: "Hosted zone ID", minWidth: 190, cell: zone => zone.id },
        ]}
        empty={<Box textAlign="center" padding="l">
          <SpaceBetween size="s">
            <Box variant="strong">{error ? "List unavailable" : search || type ? "No matching hosted zones" : "No hosted zones"}</Box>
            {error ? <Button onClick={refresh}>Retry</Button> : page > lastPage ? <Button onClick={() => setPage(lastPage)}>Go to last page</Button>
              : search || type ? <Button onClick={() => { setInput(""); setSearch(""); setType(""); setPage(1); }}>Clear filters</Button>
              : <SpaceBetween size="s">
                <Box color="text-body-secondary">Create a hosted zone to manage DNS for a domain.</Box>
                <Button variant="primary" onClick={create}>Create hosted zone</Button>
              </SpaceBetween>}
          </SpaceBetween>
        </Box>}
      />
      {deleting && <DeleteZoneModal zone={deleting} close={() => setDeleting(undefined)} onDeleted={() => {
        setDeleting(undefined);
        setSelected([]);
        setDeletedHere(true);
        if (page > 1 && data?.items.length === 1) setPage(page - 1);
        else refresh();
      }} />}
      {renderPanel(singleId ? <ZonePanel key={singleId} zoneId={singleId} /> : <>
        <Header variant="h2">{selectedItems.length ? `${selectedItems.length} hosted zones selected` : "0 hosted zone selected"}</Header>
        <p>{selectedItems.length ? "Select a single hosted zone to see its details" : "Select a hosted zone to see its details"}</p>
      </>)}
    </SpaceBetween>
  );
}
