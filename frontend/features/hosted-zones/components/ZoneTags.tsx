"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { Alert, Box, Button, FormField, Header, Input, Modal, SpaceBetween, Table } from "@cloudscape-design/components";
import Notifications from "@/components/Notifications";
import { addTag, editTag, listTags, removeTag, type ZoneTag } from "../apiExtras";
import { useZoneRequest } from "../useZoneRequest";

export default function ZoneTags({ zoneId }: { zoneId: string }) {
  const load = useCallback((signal: AbortSignal) => listTags(zoneId, signal), [zoneId]);
  const { data, loading, error, refresh } = useZoneRequest(load);
  const [mode, setMode] = useState<"add" | "edit" | "delete">();
  const [tag, setTag] = useState<ZoneTag>();
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  function open(mode: "add" | "edit" | "delete", tag?: ZoneTag) {
    setMode(mode);
    setTag(tag);
    setKey(tag?.key ?? "");
    setValue(tag?.value ?? "");
    setFailure("");
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const trimmed = key.trim();
    if (mode === "add") {
      if (!trimmed) { setFailure("Enter a tag key."); return; }
      if (data?.some(item => item.key === trimmed)) { setFailure("A tag with that key already exists."); return; }
      if ((data?.length ?? 0) >= 50) { setFailure("This hosted zone already has 50 tags."); return; }
    }
    setBusy(true);
    pending.current = true;
    try {
      if (mode === "add") await addTag(zoneId, trimmed, value);
      else if (mode === "edit" && tag) await editTag(zoneId, tag.id, value);
      else if (mode === "delete" && tag) await removeTag(zoneId, tag.id);
      setNotice(mode === "add" ? "Tag added." : mode === "edit" ? "Tag updated." : "Tag deleted.");
      setMode(undefined);
    } catch (error) { setFailure((error as Error).message); }
    finally { setBusy(false); pending.current = false; }
  }
  const title = mode === "add" ? "Add tag" : mode === "edit" ? "Edit tag value" : "Delete tag";
  return <SpaceBetween size="m">
    {notice && <Notifications items={[{ type: "success", content: notice, dismissible: true, onDismiss: () => setNotice("") }]} />}
    {error && <Alert type="error" action={<Button onClick={refresh}>Retry</Button>}>{error}</Alert>}
    <Table items={data ?? []} trackBy="id" loading={loading} loadingText="Loading tags"
      header={<Header variant="h2" counter={data ? `(${data.length}/50)` : undefined}
        actions={<Button variant="primary" disabled={loading || !data || data.length >= 50} onClick={() => open("add")}>Add tag</Button>}>Tags</Header>}
      columnDefinitions={[
        { id: "key", header: "Key", cell: item => item.key, isRowHeader: true },
        { id: "value", header: "Value", cell: item => item.value || "—" },
        { id: "actions", header: "Actions", cell: item => <SpaceBetween direction="horizontal" size="xs">
          <Button ariaLabel={`Edit tag ${item.key}`} disabled={loading} onClick={() => open("edit", item)}>Edit value</Button>
          <Button ariaLabel={`Delete tag ${item.key}`} disabled={loading} onClick={() => open("delete", item)}>Delete</Button>
        </SpaceBetween> },
      ]}
      empty={<Box textAlign="center" padding="m">No tags</Box>} />
    {mode && <Modal visible header={title} onDismiss={() => { if (!pending.current) setMode(undefined); }}
      footer={<Box float="right"><SpaceBetween direction="horizontal" size="xs">
        <Button variant="link" disabled={busy} onClick={() => setMode(undefined)}>Cancel</Button>
        <Button variant="primary" loading={busy} nativeButtonAttributes={{ form: "zone-tag-action" }}>{mode === "delete" ? "Delete" : "Save tag"}</Button>
      </SpaceBetween></Box>}>
      <form id="zone-tag-action" onSubmit={save}>
        <SpaceBetween size="m">
          {mode === "delete" ? <p>Delete the tag <strong>{tag?.key}</strong> from this hosted zone?</p> : <>
            <FormField label="Key" description={mode === "edit" ? "Tag keys are immutable." : undefined}>
              <Input readOnly={mode === "edit"} disabled={busy} value={key} nativeInputAttributes={{ maxLength: 128 }}
                onChange={({ detail }) => { setKey(detail.value); setFailure(""); }} />
            </FormField>
            <FormField label="Value (optional)">
              <Input value={value} disabled={busy} nativeInputAttributes={{ maxLength: 256 }}
                onChange={({ detail }) => { setValue(detail.value); setFailure(""); }} />
            </FormField>
          </>}
          {failure && <Alert type="error">{failure}</Alert>}
        </SpaceBetween>
      </form>
    </Modal>}
  </SpaceBetween>;
}
