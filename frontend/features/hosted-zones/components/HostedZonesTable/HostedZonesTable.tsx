"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, ButtonDropdown, CollectionPreferences, Flashbar, Header, Pagination, Select, SpaceBetween, Table, TextFilter } from "@cloudscape-design/components";
import { listZones, zonePath, zonesPath } from "../../api";
import type { Zone, ZoneType } from "../../types";
import { useZoneRequest } from "../../useZoneRequest";
import DeleteZoneModal from "../DeleteZoneModal/DeleteZoneModal";
import styles from "./HostedZonesTable.module.css";

const typeOptions = [
  { value: "", label: "All types" },
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
];
const pageSizes = [10, 20, 50].map(size => ({ value: size, label: `${size} zones per page` }));

export default function HostedZonesTable({ deleted }: { deleted: boolean }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState<ZoneType | "">("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState("10");
  const [selected, setSelected] = useState<Zone>();
  const [deleting, setDeleting] = useState<Zone>();
  const [deletedHere, setDeletedHere] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(input);
      setPage(1);
      setSelected(undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [input]);

  const load = useCallback((signal: AbortSignal) => {
    const params = new URLSearchParams({ page: String(page), page_size: size, search });
    if (type) params.set("zone_type", type);
    return listZones(params, signal);
  }, [page, size, search, type]);
  const { data, error, loading, refresh } = useZoneRequest(load);
  const selection = data?.items.find(zone => zone.id === selected?.id);
  const create = () => router.push(zonesPath + "/create");
  const lastPage = Math.max(1, data?.total_pages ?? page);

  return (
    <SpaceBetween size="m">
      {(deleted || deletedHere) && <Flashbar items={[{
        type: "success", content: "Hosted zone deleted.", dismissible: true,
        onDismiss: () => { setDeletedHere(false); if (deleted) router.replace(zonesPath); },
      }]} />}
      {error && <Alert type="error" header="Could not load hosted zones">{error}</Alert>}
      <Table<Zone>
        variant="borderless"
        header={<Header variant="h1" counter={data ? `(${data.total})` : undefined}
          description="Search by domain name, description, or hosted zone ID. Use the type filter to narrow results." actions={
          <SpaceBetween direction="horizontal" size="xs">
            <Button iconName="refresh" ariaLabel="Refresh hosted zones" onClick={refresh} />
            <Button disabled={!selection} onClick={() => selection && router.push(zonePath(selection.id))}>View details</Button>
            <Button disabled={!selection} onClick={() => selection && router.push(zonePath(selection.id) + "/edit")}>Edit</Button>
            <ButtonDropdown disabled={!selection} items={[{ id: "tier", text: "Change tier" }]}
              onItemClick={() => selection && router.push(zonePath(selection.id) + "/edit#tier")}>Manage tier</ButtonDropdown>
            <Button disabled={!selection} onClick={() => setDeleting(selection)}>Delete</Button>
            <Button variant="primary" onClick={create}>Create hosted zone</Button>
          </SpaceBetween>
        }>Hosted zones</Header>}
        filter={<div className={styles.filters}>
          <TextFilter filteringText={input} filteringAriaLabel="Search hosted zones"
            filteringPlaceholder="Search by domain, description, or ID" onChange={({ detail }) => setInput(detail.filteringText)} />
          <Select ariaLabel="Filter by zone type" options={typeOptions}
            selectedOption={typeOptions.find(option => option.value === type) ?? typeOptions[0]}
            onChange={({ detail }) => { setType(detail.selectedOption.value as ZoneType | ""); setPage(1); setSelected(undefined); }} />
        </div>}
        pagination={<Pagination ariaLabels={{ nextPageLabel: "Next page", previousPageLabel: "Previous page", pageLabel: n => `Page ${n}` }}
          currentPageIndex={Math.min(page, lastPage)} pagesCount={lastPage}
          onChange={({ detail }) => { setPage(detail.currentPageIndex); setSelected(undefined); }} />}
        preferences={<CollectionPreferences title="Table preferences" confirmLabel="Apply" cancelLabel="Cancel"
          preferences={{ pageSize: Number(size) }}
          pageSizePreference={{ title: "Page size", options: pageSizes }}
          onConfirm={({ detail }) => { setSize(String(detail.pageSize ?? 10)); setPage(1); setSelected(undefined); }} />}
        items={data?.items ?? []} trackBy="id" loading={loading} loadingText="Loading hosted zones"
        selectionType="single" selectedItems={selection ? [selection] : []}
        ariaLabels={{ itemSelectionLabel: (_, zone) => `Select ${zone.domain_name}`, selectionGroupLabel: "Hosted zone selection" }}
        onSelectionChange={({ detail }) => setSelected(detail.selectedItems[0])}
        columnDefinitions={[
          { id: "name", header: "Hosted zone name", cell: zone => <Link href={zonePath(zone.id)}>{zone.domain_name}</Link>, isRowHeader: true },
          { id: "tier", header: "Tier", cell: zone => zone.tier === "advanced" ? "Advanced" : "Standard" },
          { id: "type", header: "Type", cell: zone => zone.zone_type === "public" ? "Public" : "Private" },
          { id: "creator", header: "Created by", cell: zone => zone.created_by },
          { id: "records", header: "Record count", cell: zone => zone.record_count },
          { id: "description", header: "Description", cell: zone => zone.description || "—" },
          { id: "id", header: "Hosted zone ID", cell: zone => zone.id },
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
        setSelected(undefined);
        setDeletedHere(true);
        if (page > 1 && data?.items.length === 1) setPage(page - 1);
        else refresh();
      }} />}
    </SpaceBetween>
  );
}
