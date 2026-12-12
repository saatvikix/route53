"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, ButtonDropdown, CollectionPreferences, FormField, Header, Modal, Pagination, Select, SpaceBetween, StatusIndicator, Table, TextFilter, Textarea } from "@cloudscape-design/components";
import Notifications from "@/components/Notifications";
import { PanelFields, useContextPanel } from "@/components/layout/ConsoleLayout/ContextPanel";
import { useZoneRequest } from "@/features/hosted-zones/useZoneRequest";
import { deleteRecord, listRecords, recordFormPath, setProtection } from "../api";
import { policies, recordTypes, type DnsRecord } from "../types";
import styles from "./RecordTable.module.css";

const any = { value: "", label: "Any" };
const flags = [any, { value: "true", label: "Yes" }, { value: "false", label: "No" }];
const types = [any, ...recordTypes.map(value => ({ value, label: value }))];
const routes = [any, ...Object.entries(policies).map(([value, label]) => ({ value, label }))];
const columns = [
  { id: "name", header: "Record name", minWidth: 180, cell: (r: DnsRecord) => r.record_name, isRowHeader: true },
  { id: "type", header: "Type", cell: (r: DnsRecord) => r.record_type },
  { id: "policy", header: "Routing policy", minWidth: 115, cell: (r: DnsRecord) => policies[r.routing_policy] },
  { id: "identifier", header: "Differentiator", cell: (r: DnsRecord) => r.differentiator ?? "—" },
  { id: "alias", header: "Alias", cell: (r: DnsRecord) => r.is_alias ? "Yes" : "No" },
  { id: "value", header: "Value / route traffic to", minWidth: 245, cell: (r: DnsRecord) => <div className={styles.recordValues}>{r.is_alias ? r.alias_target : r.values?.map((value, index) => <div key={index} title={value}>{value}</div>)}</div> },
  { id: "ttl", header: "TTL", cell: (r: DnsRecord) => r.is_alias ? "N/A" : r.ttl },
  { id: "health", header: "Health check ID", cell: (r: DnsRecord) => r.health_check_id ?? "—" },
  { id: "evaluate", header: "Evaluate target health", cell: (r: DnsRecord) => r.evaluate_target_health == null ? "—" : r.evaluate_target_health ? "Yes" : "No" },
  { id: "id", header: "Record ID", cell: (r: DnsRecord) => r.id },
  { id: "protection", header: "Protection", cell: (r: DnsRecord) => <StatusIndicator type={r.is_protected ? "success" : "stopped"}>{r.is_protected ? r.protection_comment || "Protected" : "Not protected"}</StatusIndicator> },
];
const defaultColumns = columns.filter(column => !["id", "health", "evaluate"].includes(column.id)).map(column => column.id);

export default function RecordTable({ zoneId, domain, protectedOnly = false }: { zoneId: string; domain: string; protectedOnly?: boolean }) {
  const router = useRouter();
  const [filters, setFilters] = useState({ search: "", record_type: "", routing_policy: "", is_alias: "" });
  const [page, setPage] = useState(1);
  const [pageSize, setSize] = useState(10);
  const [visible, setVisible] = useState<readonly string[]>(defaultColumns);
  const [selectedIds, setSelected] = useState<string[]>([]);
  const { openPanel, renderPanel } = useContextPanel();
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
  const selectedItems = data?.items.filter(item => selectedIds.includes(item.id)) ?? [];
  const selected = selectedItems.length === 1 ? selectedItems[0] : undefined;
  const canEdit = !!selected && !selected.is_protected && !loading;
  const defaultRecord = selected?.record_name === domain && ["NS", "SOA"].includes(selected.record_type);
  const pageCount = Math.max(1, data?.total_pages ?? page);

  function changeFilter(key: keyof typeof filters, value: string) {
    setFilters(current => ({ ...current, [key]: value }));
    setSelected([]);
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
      if (dialog === "delete" || protectedOnly) setSelected([]);
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const dialogTitle = dialog === "delete" ? "Delete selected record?" : dialog === "protect" ? "Enable record protection" : "Remove record protection";
  const edit = () => { if (selected && canEdit) router.push(recordFormPath(zoneId, selected.id)); };
  const protection = () => { if (selected && !loading) openDialog(selected.is_protected ? "unprotect" : "protect"); };

  return <SpaceBetween size="m">
    {notice && <Notifications items={[{ type: "success", content: notice, dismissible: true, onDismiss: () => setNotice("") }]} />}
    {error && <Alert type="error" header="Could not load records">{error}</Alert>}
    <Table columnDefinitions={columns} visibleColumns={visible} items={data?.items ?? []} trackBy="id"
      loading={loading} loadingText="Loading records" selectionType="multi" selectedItems={selectedItems}
      ariaLabels={{ allItemsSelectionLabel: ({ selectedItems }) => selectedItems.length && selectedItems.length === data?.items.length
        ? "Deselect all records on this page" : "Select all records on this page",
        itemSelectionLabel: (_, item) => `Select ${item.record_name} ${item.record_type}`, selectionGroupLabel: "Record selection" }}
      onSelectionChange={({ detail }) => {
        setSelected(detail.selectedItems.map(item => item.id));
        if (detail.selectedItems.length) openPanel();
      }}
      header={<Header variant="h2" counter={data ? `(${selectedItems.length ? selectedItems.length + "/" : ""}${data.total})` : undefined}
        description="Search by record name or value, or use the filters to narrow results."
        actions={<div className={styles.actions}>
          <Button iconName="refresh" ariaLabel="Refresh records" onClick={refresh} />
          {!protectedOnly && <Button disabled={!canEdit}
            disabledReason={selected?.is_protected ? "Remove protection before editing." : undefined}
            onClick={edit}>Edit record</Button>}
          <ButtonDropdown disabled={!selected || loading} items={[
            { id: "protect", text: "Enable protection", disabled: selected?.is_protected },
            { id: "unprotect", text: "Remove protection", disabled: !selected?.is_protected },
          ]} onItemClick={protection}>Manage record protection</ButtonDropdown>
          {!protectedOnly && <>
            <Button disabled={!selected || selected.is_protected || defaultRecord || loading}
              disabledReason={selected?.is_protected ? "Remove protection before deleting." : defaultRecord ? "Default apex records cannot be deleted." : undefined}
              onClick={() => openDialog("delete")}>Delete record</Button>
            <Button variant="primary" onClick={() => router.push(recordFormPath(zoneId))}>Create record</Button>
          </>}
        </div>}>{protectedOnly ? "Record protections" : "Records"}</Header>}
      filter={<div className={styles.filters}>
        <TextFilter filteringText={filters.search} filteringAriaLabel="Search records" filteringPlaceholder="Filter records by property or value"
          onChange={({ detail }) => changeFilter("search", detail.filteringText)} />
        {filter("record_type", "Type", types)}
        {filter("routing_policy", "Routing policy", routes)}
        {filter("is_alias", "Alias", flags)}
      </div>}
      pagination={<Pagination currentPageIndex={Math.min(page, pageCount)} pagesCount={pageCount}
        ariaLabels={{ nextPageLabel: "Next page", previousPageLabel: "Previous page", pageLabel: n => `Page ${n}` }}
        onChange={({ detail }) => { setPage(detail.currentPageIndex); setSelected([]); }} />}
      preferences={<CollectionPreferences title="Record table preferences" confirmLabel="Apply" cancelLabel="Cancel"
        preferences={{ pageSize, visibleContent: visible }}
        pageSizePreference={{ title: "Records per page", options: [10, 20, 50].map(value => ({ value, label: String(value) })) }}
        visibleContentPreference={{ title: "Columns", options: [{ label: "Record columns", options: columns.map(col => ({ id: col.id, label: col.header, editable: col.id !== "name" })) }] }}
        onConfirm={({ detail }) => { setSize(detail.pageSize ?? 10); setVisible(detail.visibleContent ?? defaultColumns); setPage(1); setSelected([]); }} />}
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
    {renderPanel(selected ? <>
      <Header variant="h2">Record details</Header>
      <div className={styles.actions}>
        <Button disabled={!canEdit} onClick={edit}>Edit record</Button>
        <Button disabled={loading} onClick={protection}>{selected.is_protected ? "Remove protection" : "Enable protection"}</Button>
      </div>
      <PanelFields fields={[
        ["Record name", selected.record_name],
        ["Record type", selected.record_type],
        [selected.is_alias ? "Alias target" : "Value", selected.is_alias ? selected.alias_target : selected.values?.map((value, index) => <div key={index}>{value}</div>)],
        ["Alias", selected.is_alias ? "Yes" : "No"],
        ["TTL", selected.is_alias ? "Not applicable" : selected.ttl],
        ["Routing policy", policies[selected.routing_policy]],
        ...(selected.differentiator ? [["Differentiator", selected.differentiator] as [string, string]] : []),
        ...(selected.routing_config ? Object.entries(selected.routing_config).map(([key, value]): [string, string] =>
          [key.replaceAll("_", " "), typeof value === "object" ? JSON.stringify(value) : String(value)]) : []),
        ...(selected.health_check_id ? [["Health check ID", selected.health_check_id] as [string, string]] : []),
        ...(selected.evaluate_target_health != null ? [["Evaluate target health", selected.evaluate_target_health ? "Yes" : "No"] as [string, string]] : []),
        ["Record protection", selected.is_protected ? selected.protection_comment ? `Protected · ${selected.protection_comment}` : "Protected" : "Not protected"],
      ]} />
    </> : <>
      <Header variant="h2">{selectedItems.length} records selected</Header>
      <p>{selectedItems.length ? "Select a single record to see its details" : "Select a record to see its details"}</p>
    </>)}
  </SpaceBetween>;
}
