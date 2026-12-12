"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, ColumnLayout, Container, Form, FormField, Header, Input, Select, SpaceBetween, Spinner, Textarea, Toggle } from "@cloudscape-design/components";
import { BreadcrumbLabel } from "@/components/layout/Breadcrumbs/labels";
import { getZone, zonePath } from "@/features/hosted-zones/api";
import { useZoneRequest } from "@/features/hosted-zones/useZoneRequest";
import { createRecords, getRecord, updateRecord } from "../api";
import { configFields, makeRecordDraft, relativeName, toRecordInput, type RecordDraft } from "../recordDraft";
import { policies, recordTypes, type DnsRecord, type RecordCreate, type RecordType, type RoutingPolicy } from "../types";

const aliasTypes: RecordType[] = ["A", "AAAA", "CNAME"];
const examples: Partial<Record<RecordType, string>> = {
  A: "192.0.2.10", AAAA: "2001:db8::1", CNAME: "target.example.net.", TXT: '"verification=example"',
  MX: "10 mail.example.net.", NS: "ns1.example.net.", PTR: "host.example.net.",
  SRV: "10 5 5060 sip.example.net.", CAA: '0 issue "ca.example.net"',
};
function Fields({ draft, index, domain, edit, locked, busy, change, remove }: {
  draft: RecordDraft; index: number; domain: string; edit: boolean; locked: boolean;
  busy: boolean; change: (patch: Partial<RecordDraft>) => void; remove?: () => void;
}) {
  function input(label: string, value: string, onChange: (value: string) => void, placeholder?: string) {
    return <FormField label={label}><Input value={value} disabled={busy} placeholder={placeholder} onChange={({ detail }) => onChange(detail.value)} /></FormField>;
  }
  function config(key: string, value: string) {
    change({ configValues: { ...draft.configValues, [key]: value } });
  }
  const name = relativeName(draft.name, domain);
  return <Container header={<Header variant="h2" actions={remove && <Button formAction="none" disabled={busy} onClick={remove}>Remove</Button>}>
    {edit ? "Record configuration" : `Record ${index + 1}`}
  </Header>}>
    <SpaceBetween size="m">
      <ColumnLayout columns={2}>
        <FormField label="Record name" description="Enter a subdomain or leave blank for the zone apex."
          constraintText={name ? `${name}.${domain}` : domain}>
          <Input value={draft.name} placeholder="www" disabled={busy || locked}
            nativeInputAttributes={{ maxLength: 253 }} onChange={({ detail }) => change({ name: detail.value })} />
        </FormField>
        <FormField label="Record type"><Select options={recordTypes.map(value => ({ value, label: value }))}
          disabled={busy || locked} selectedOption={{ value: draft.type, label: draft.type }}
          onChange={({ detail }) => {
            const type = detail.selectedOption.value as RecordType;
            change({ type, alias: draft.alias && aliasTypes.includes(type) });
          }} /></FormField>
      </ColumnLayout>
      <Toggle checked={draft.alias} disabled={busy || !aliasTypes.includes(draft.type)}
        onChange={({ detail }) => change({ alias: detail.checked })}>Alias</Toggle>
      {draft.alias ? <SpaceBetween size="s">
        <ColumnLayout columns={2}>
          {input("Alias endpoint type (optional)", draft.endpoint, endpoint => change({ endpoint }), "load_balancer")}
          {input("Alias region (optional)", draft.region, region => change({ region }), "ap-south-1")}
        </ColumnLayout>
        <FormField label="Alias target" description="Enter a simulated DNS target.">
          <Input value={draft.target} placeholder="demo-lb.example.net" disabled={busy} onChange={({ detail }) => change({ target: detail.value })} />
        </FormField>
        <Toggle checked={draft.evaluate} disabled={busy} onChange={({ detail }) => change({ evaluate: detail.checked })}>Evaluate target health</Toggle>
      </SpaceBetween> : <FormField label="Value" constraintText="Enter each value on a separate line.">
        <Textarea value={draft.values} disabled={busy} placeholder={examples[draft.type] ?? "Enter a record value"} onChange={({ detail }) => change({ values: detail.value })} />
      </FormField>}
      <ColumnLayout columns={2}>
        {!draft.alias && <FormField label="TTL (seconds)" constraintText="Leave blank to use 300 seconds.">
          <SpaceBetween direction="horizontal" size="xs">
            <Input type="number" value={draft.ttl} disabled={busy} onChange={({ detail }) => change({ ttl: detail.value })} />
            {[["1m", "60"], ["1h", "3600"], ["1d", "86400"]].map(([label, ttl]) =>
              <Button key={label} formAction="none" disabled={busy} onClick={() => change({ ttl })}>{label}</Button>)}
          </SpaceBetween>
        </FormField>}
        <FormField label="Routing policy" description="Routing settings are stored for this demo.">
          <Select options={Object.entries(policies).map(([value, label]) => ({ value, label }))} disabled={busy}
            selectedOption={{ value: draft.policy, label: policies[draft.policy] }}
            onChange={({ detail }) => {
              const policy = detail.selectedOption.value as RoutingPolicy;
              if (policy !== draft.policy) change({ policy, config: {}, configValues: { weight: "70", role: "PRIMARY" } });
            }} />
        </FormField>
      </ColumnLayout>
      {draft.policy !== "simple" && input("Differentiator", draft.identifier, identifier => change({ identifier }), "Unique record identifier")}
      {draft.policy === "weighted" && input("Weight (0–255)", draft.configValues.weight, value => config("weight", value))}
      {draft.policy === "failover" && <FormField label="Failover role"><Select disabled={busy}
        options={["PRIMARY", "SECONDARY"].map(value => ({ value, label: value }))}
        selectedOption={{ value: draft.configValues.role, label: draft.configValues.role }}
        onChange={({ detail }) => config("role", detail.selectedOption.value ?? "PRIMARY")} /></FormField>}
      {(configFields[draft.policy] ?? []).map(({ key, label }) => <div key={key}>
        {input(label, draft.configValues[key] ?? "", value => config(key, value))}
      </div>)}
      {input("Health check ID (optional)", draft.health, health => change({ health }))}
      {!edit && <>
        <Toggle checked={draft.protect} disabled={busy} onChange={({ detail }) => change({ protect: detail.checked })}>Enable record protection</Toggle>
        {draft.protect && <FormField label="Protection comment (optional)">
          <Textarea value={draft.comment} disabled={busy} onChange={({ detail }) => change({ comment: detail.value.slice(0, 256) })} />
        </FormField>}
      </>}
    </SpaceBetween>
  </Container>;
}

function Editor({ zoneId, domain, record }: { zoneId: string; domain: string; record?: DnsRecord }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState(() => [makeRecordDraft(1, domain, record)]);
  const count = useRef(2);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const back = zonePath(zoneId);
  const locked = !!record && record.record_name === domain && ["NS", "SOA"].includes(record.record_type);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || record?.is_protected) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      if (record) {
        await updateRecord(zoneId, record.id, toRecordInput(drafts[0]));
      } else {
        const entries: RecordCreate[] = drafts.map(draft => ({
          ...toRecordInput(draft),
          is_protected: draft.protect,
          protection_comment: draft.protect ? draft.comment.trim() || null : null,
        }));
        await createRecords(zoneId, entries);
      }
      router.push(back + "?result=" + (record ? "record-updated" : "records-created"));
      return;
    } catch (error) {
      setError((error as Error).message);
    }
    setBusy(false);
    inFlight.current = false;
  }
  if (record?.is_protected) return <Alert type="warning" header="Record is protected"
    action={<Button onClick={() => router.push(back)}>Back to records</Button>}>Remove protection before editing this record.</Alert>;

  return <form onSubmit={submit}>
    <Form header={<Header variant="h1">{record ? "Edit record" : "Create record"}</Header>}
      errorText={error || undefined}
      actions={<SpaceBetween direction="horizontal" size="xs">
        <Button formAction="none" variant="link" disabled={busy} onClick={() => router.push(back)}>Cancel</Button>
        <Button variant="primary" loading={busy}>{record ? "Save changes" : drafts.length === 1 ? "Create record" : "Create records"}</Button>
      </SpaceBetween>}>
      <SpaceBetween size="m">
        {!record && <Header variant="h2">Quick create record</Header>}
        {drafts.map((draft, index) => <Fields key={draft.id} draft={draft} index={index} domain={domain}
          edit={!!record} locked={locked} busy={busy}
          change={patch => { setError(""); setDrafts(current => current.map(item => item.id === draft.id ? { ...item, ...patch } : item)); }}
          remove={drafts.length > 1 ? () => setDrafts(current => current.filter(item => item.id !== draft.id)) : undefined} />)}
        {!record && <Box textAlign="right"><Button formAction="none" disabled={busy || drafts.length >= 100} onClick={() => {
          const id = count.current++;
          setDrafts(current => [...current, makeRecordDraft(id, domain)]);
        }}>Add another record</Button></Box>}
      </SpaceBetween>
    </Form>
  </form>;
}

export default function RecordForm({ zoneId, recordId }: { zoneId: string; recordId?: string }) {
  const load = useCallback(async (signal: AbortSignal) => {
    const [zone, record] = await Promise.all([getZone(zoneId, signal), recordId ? getRecord(zoneId, recordId, signal) : undefined]);
    return { zone, record };
  }, [zoneId, recordId]);
  const { data, error, refresh } = useZoneRequest(load);
  if (!data) return error ? <Alert type="error" action={<Button onClick={refresh}>Retry</Button>}>{error}</Alert>
    : <div role="status"><Spinner /> Loading record configuration</div>;
  return <>
    <BreadcrumbLabel href={zonePath(zoneId)} text={data.zone.domain_name} />
    <Editor key={recordId ?? zoneId} zoneId={zoneId} domain={data.zone.domain_name} record={data.record} />
  </>;
}
