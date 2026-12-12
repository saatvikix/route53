"use client";

import { useRef, useState } from "react";
import { Alert, Box, Button, FormField, Input, Modal, SpaceBetween } from "@cloudscape-design/components";
import { deleteZone } from "../../api";
import type { Zone } from "../../types";

export default function DeleteZoneModal({ zone, close, onDeleted }: {
  zone: Zone; close: () => void; onDeleted: () => void;
}) {
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function confirm() {
    if (confirmation !== "delete" || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      await deleteZone(zone.id);
    } catch (error) {
      setError((error as Error).message);
      setPending(false);
      inFlight.current = false;
      return;
    }
    onDeleted();
  }

  return (
    <Modal visible header="Delete hosted zone" onDismiss={() => { if (!inFlight.current) close(); }}
      footer={<Box float="right"><SpaceBetween direction="horizontal" size="xs">
        <Button variant="link" disabled={pending} onClick={close}>Cancel</Button>
        <Button variant="primary" loading={pending} disabled={confirmation !== "delete"} onClick={confirm}>Delete hosted zone</Button>
      </SpaceBetween></Box>}>
      <SpaceBetween size="m">
        <Alert type="warning">Deleting <strong>{zone.domain_name}</strong> removes its default records and tags. This action cannot be undone.</Alert>
        {error && <Alert type="error" header="Could not delete hosted zone">{error}</Alert>}
        <FormField label="Type delete to confirm">
          <Input value={confirmation} disabled={pending} onChange={({ detail }) => setConfirmation(detail.value)} />
        </FormField>
      </SpaceBetween>
    </Modal>
  );
}
