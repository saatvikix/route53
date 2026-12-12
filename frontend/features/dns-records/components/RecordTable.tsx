"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, CollectionPreferences, Flashbar, FormField, Header, Modal, Pagination, Select, SpaceBetween, StatusIndicator, Table, TextFilter, Textarea } from "@cloudscape-design/components";
import { useZoneRequest } from "@/features/hosted-zones/useZoneRequest";
import { deleteRecord, listRecords, recordFormPath, setProtection } from "../api";
import { policies, recordTypes, type DnsRecord } from "../types";

const any = { value: "", label: "Any" };
const flags = [any, { value: "true", label: "Yes" }, { value: "false", label: "No" }];
const types = [any, ...recordTypes.map(value => ({ value, label: value }))];
const routes = [any, ...Object.entries(policies).map(([value, label]) => ({ value, label }))];
const columns = [
  { id: "name", header: "Record name", cell: (r: DnsRecord) => r.record_name, isRowHeader: true },
  { id: "type", header: "Type", cell: (r: DnsRecord) => r.record_type },
  { id: "policy", header: "Routing policy", cell: (r: DnsRecord) => policies[r.routing_policy] },
  { id: "identifier", header: "Differentiator", cell: (r: DnsRecord) => r.differentiator ?? "—" },
  { id: "alias", header: "Alias", cell: (r: DnsRecord) => r.is_alias ? "Yes" : "No" },
  { id: "value", header: "Value / route traffic to", cell: (r: DnsRecord) => r.is_alias ? r.alias_target : r.values?.map((value, index) => <div key={index}>{value}</div>) },
  { id: "ttl", header: "TTL", cell: (r: DnsRecord) => r.is_alias ? "N/A" : r.ttl },
  { id: "health", header: "Health check ID", cell: (r: DnsRecord) => r.health_check_id ?? "—" },
  { id: "evaluate", header: "Evaluate target health", cell: (r: DnsRecord) => r.evaluate_target_health == null ? "—" : r.evaluate_target_health ? "Yes" : "No" },
  { id: "id", header: "Record ID", cell: (r: DnsRecord) => r.id },
  { id: "protection", header: "Protection", cell: (r: DnsRecord) => <StatusIndicator type={r.is_protected ? "success" : "stopped"}>{r.is_protected ? r.protection_comment || "Protected" : "Not protected"}</StatusIndicator> },
];
const defaultColumns = columns.filter(column => !["id", "health", "evaluate"].includes(column.id)).map(column => column.id);

export default function RecordTable({ zoneId, domain, protectedOnly = false }: { zoneId: string; domain: string; protectedOnly?: boolean }) {
  const router = useRouter();
  const [filters, setFilters] = useState({ search: "", record_type: "", routing_policy: "", is_alias: "", is_protected: "" });
  const [page, setPage] = useState(1);
  const [pageSize, setSize] = useState(10);
  const [visible, setVisible] = useState<readonly string[]>(defaultColumns);
  const [selectedId, setSelected] = useState("");
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<"delete" | "protect" | "unprotect">();
  const [comment, setComment] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const load = useCallback((signal: AbortSignal) => {
    const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
    if (protectedOnly) query.set("is_protected", "true");
    return listRecords(zoneId, query, signal);
  }, [filters, page, pageSize, protectedOnly, zoneId]);
  const { data, loading, error, refresh } = useZoneRequest(load);
  const selected = data?.items.find(item => item.id === selectedId);
  const defaultRecord = selected?.record_name === domain && ["NS", "SOA"].includes(selected.record_type);
  const pageCount = Math.max(1, data?.total_pages ?? page);

  function changeFilter(key: keyof typeof filters, value: string) {
    setFilters(current => ({ ...current, [key]: value }));
    setSelected("");
    setPage(1);
  }
  function filter(key: keyof typeof filters, label: string, options: typeof flags) {
    return <Select ariaLabel={label} options={options.map(option => option.value ? option : { ...option, label })}
      selectedOption={options.find(option => option.value === filters[key] && option.value) ?? { value: "", label }}
      onChange={({ detail }) => changeFilter(key, detail.selectedOption.value ?? "")} />;
  }
  function openDialog(action: typeof dialog) {
    setFailure("");
    setComment("");
    setDialog(action);
  }
  async function confirm() {
    if (!selected || !dialog || pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailure("");
    try {
      if (dialog === "delete") await deleteRecord(zoneId, selected.id);
      else await setProtection(zoneId, selected.id, dialog === "protect", comment.trim() || undefined);
      if ((dialog === "delete" || protectedOnly) && data?.items.length === 1 && page > 1) setPage(page - 1);
      setNotice(dialog === "delete" ? "Record deleted." : dialog === "protect" ? "Record protection enabled." : "Record protection removed.");
      setDialog(undefined);
      setSelected("");
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const dialogTitle = dialog === "delete" ? "Delete selected record?" : dialog === "protect" ? "Enable record protection" : "Remove record protection";

  return <SpaceBetween size="m">
    {notice && <Flashbar items={[{ type: "success", content: notice, dismissible: true, onDismiss: () => setNotice("") }]} />}
    {error && <Alert type="error" header="Could not load records">{error}</Alert>}
    <Table columnDefinitions={columns} visibleColumns={visible} items={data?.items ?? []} trackBy="id" wrapLines
      loading={loading} loadingText="Loading records" selectionType="single" selectedItems={selected ? [selected] : []}
      ariaLabels={{ itemSelectionLabel: (_, item) => `Select ${item.record_name} ${item.record_type}`, selectionGroupLabel: "Record selection" }}
      onSelectionChange={({ detail }) => setSelected(detail.selectedItems[0]?.id ?? "")}
      header={<Header variant="h2" counter={data ? `(${data.total})` : undefined}
        actions={<SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" ariaLabel="Refresh records" onClick={refresh} />
          {!protectedOnly && <Button disabled={!selected || selected.is_protected || loading}
            disabledReason={selected?.is_protected ? "Remove protection before editing." : undefined}
            onClick={() => selected && router.push(recordFormPath(zoneId, selected.id))}>Edit record</Button>}
          <Button disabled={!selected || loading} onClick={() => openDialog(selected?.is_protected ? "unprotect" : "protect")}>
            {selected?.is_protected ? "Remove protection" : "Enable protection"}
          </Button>
          {!protectedOnly && <>
            <Button disabled={!selected || selected.is_protected || defaultRecord || loading}
              disabledReason={selected?.is_protected ? "Remove protection before deleting." : defaultRecord ? "Default apex records cannot be deleted." : undefined}
              onClick={() => openDialog("delete")}>Delete record</Button>
            <Button variant="primary" onClick={() => router.push(recordFormPath(zoneId))}>Create record</Button>
          </>}
        </SpaceBetween>}>{protectedOnly ? "Record protections" : "Records"}</Header>}
      filter={<SpaceBetween direction="horizontal" size="xs">
        <TextFilter filteringText={filters.search} filteringAriaLabel="Search records" filteringPlaceholder="Search records"
          onChange={({ detail }) => changeFilter("search", detail.filteringText)} />
        {filter("record_type", "Type", types)}
        {filter("routing_policy", "Routing policy", routes)}
        {filter("is_alias", "Alias", flags)}
        {!protectedOnly && filter("is_protected", "Protected", flags)}
      </SpaceBetween>}
      pagination={<Pagination currentPageIndex={Math.min(page, pageCount)} pagesCount={pageCount}
        onChange={({ detail }) => { setPage(detail.currentPageIndex); setSelected(""); }} />}
      preferences={<CollectionPreferences title="Record table preferences" confirmLabel="Apply" cancelLabel="Cancel"
        preferences={{ pageSize, visibleContent: visible }}
        pageSizePreference={{ title: "Records per page", options: [10, 20, 50].map(value => ({ value, label: String(value) })) }}
        visibleContentPreference={{ title: "Columns", options: [{ label: "Record columns", options: columns.map(col => ({ id: col.id, label: col.header, editable: col.id !== "name" })) }] }}
        onConfirm={({ detail }) => { setSize(detail.pageSize ?? 10); setVisible(detail.visibleContent ?? defaultColumns); setPage(1); setSelected(""); }} />}
      empty={<Box textAlign="center" padding="l">
        {error ? <Button onClick={refresh}>Retry</Button> : page > pageCount
          ? <Button onClick={() => setPage(pageCount)}>Go to last page</Button> : "No matching records"}
      </Box>} />
    {dialog && selected && <Modal visible header={dialogTitle} onDismiss={() => { if (!pending.current) setDialog(undefined); }}
      footer={<Box float="right"><SpaceBetween direction="horizontal" size="xs">
        <Button variant="link" disabled={busy} onClick={() => setDialog(undefined)}>Cancel</Button>
        <Button variant="primary" loading={busy} onClick={confirm}>{dialog === "delete" ? "Delete" : "Confirm"}</Button>
      </SpaceBetween></Box>}>
      <SpaceBetween size="m">
        <strong>{selected.record_name} · {selected.record_type}</strong>
        {dialog === "delete" && <Alert type="warning">This permanently deletes the selected record.</Alert>}
        {dialog === "protect" && <FormField label="Protection comment (optional)" constraintText="Up to 256 characters">
          <Textarea value={comment} onChange={({ detail }) => setComment(detail.value.slice(0, 256))} disabled={busy} />
        </FormField>}
        {dialog === "unprotect" && <Box>Removing protection allows the record to be edited or deleted when permitted.</Box>}
        {failure && <Alert type="error">{failure}</Alert>}
      </SpaceBetween>
    </Modal>}
  </SpaceBetween>;
}
