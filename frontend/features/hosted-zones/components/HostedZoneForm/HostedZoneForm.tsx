"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, ColumnLayout, Container, Form, FormField, Header, Input, Popover, SpaceBetween, Textarea, Tiles } from "@cloudscape-design/components";
import { createZone, updateZone, zonePath, zonesPath } from "../../api";
import type { Tag, ZoneDetail, ZoneTier, ZoneType } from "../../types";
import styles from "./HostedZoneForm.module.css";

const maxTags = 50;

function validateTags(tags: Tag[]) {
  const keys = tags.map(tag => tag.key.trim());
  const counts = new Map<string, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return keys.map(key => !key ? "Enter a tag key." : (counts.get(key) ?? 0) > 1 ? "Tag keys must be unique." : "");
}

export default function HostedZoneForm({ zone }: { zone?: ZoneDetail }) {
  const router = useRouter();
  const [domain, setDomain] = useState("");
  const [description, setDescription] = useState(zone?.description ?? "");
  const [type, setType] = useState<ZoneType>("public");
  const [tier, setTier] = useState<ZoneTier>(zone?.tier ?? "standard");
  const [tags, setTags] = useState<(Tag & { id: number })[]>([]);
  const nextTagId = useRef(0);
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [validated, setValidated] = useState(false);
  const [validatedTags, setValidatedTags] = useState<number[]>([]);
  const cancelPath = zone ? zonePath(zone.id) : zonesPath;
  const name = domain.trim().toLowerCase().replace(/\.+$/, "");
  const invalidDomain = !name || !name.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  const tagErrors = validateTags(tags);

  function updateTag(id: number, field: keyof Tag, value: string) {
    setError("");
    setTags(current => current.map(tag => tag.id === id ? { ...tag, [field]: value } : tag));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    setError("");
    const normalizedTags = tags.map(({ key, value }) => ({ key: key.trim(), value }));
    setValidated(true);
    setValidatedTags(tags.map(tag => tag.id));
    if (!zone && (invalidDomain || tagErrors.some(Boolean))) return;
    inFlight.current = true;
    setPending(true);
    try {
      const fields = { description: description || null, tier };
      const saved = zone ? await updateZone(zone.id, fields)
        : await createZone({ ...fields, domain_name: name, zone_type: type, tags: normalizedTags });
      router.push(zonePath(saved.id) + "?result=" + (zone ? "updated" : "created"));
    } catch (error) {
      setError((error as Error).message);
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className={styles.form}>
      <Form header={<Header variant="h1" info={!zone && <Popover triggerType="text" header="Hosted zones" dismissButton={false}
        content="A hosted zone groups DNS records for a domain and its subdomains.">Info</Popover>}>
        {zone ? `Edit ${zone.domain_name}` : "Create hosted zone"}
      </Header>}
        errorText={error || undefined}
        actions={<SpaceBetween direction="horizontal" size="xs">
          <Button formAction="none" variant="link" disabled={pending} onClick={() => router.push(cancelPath)}>Cancel</Button>
          <Button formAction="submit" variant="primary" loading={pending}>{zone ? "Save changes" : "Create hosted zone"}</Button>
        </SpaceBetween>}>
        <SpaceBetween size="l">
          <Container header={<Header variant="h2"
            description="A hosted zone is a container that holds information about how you want to route traffic for a domain, such as example.com, and its subdomains.">Hosted zone configuration</Header>}>
            <SpaceBetween size="m">
              {zone ? <ColumnLayout columns={3} variant="text-grid">
                <div><Box variant="awsui-key-label">Hosted zone ID</Box>{zone.id}</div>
                <div><Box variant="awsui-key-label">Type</Box>{zone.zone_type === "public" ? "Public" : "Private"}</div>
                <div><Box variant="awsui-key-label">Record count</Box>{zone.record_count}</div>
              </ColumnLayout> : <FormField label="Domain name" description="Enter the domain you want this hosted zone to serve."
                errorText={validated && invalidDomain ? "Enter a valid domain name, such as example.com." : undefined}
                constraintText="Use up to 253 characters. Labels can contain letters, digits, and hyphens.">
                <Input autoComplete={false} placeholder="example.com" value={domain} disabled={pending} onChange={({ detail }) => setDomain(detail.value)} nativeInputAttributes={{ maxLength: 253 }} />
              </FormField>}
              <FormField label={<>Description <i>– optional</i></>} description="Distinguish this zone from others with the same domain name."
                constraintText={`${description.length}/256 characters`}>
                <Textarea placeholder="This hosted zone is used for…" value={description} disabled={pending} onChange={({ detail }) => setDescription(detail.value.slice(0, 256))} />
              </FormField>
              {!zone && <>
                <FormField label="Type" description="The type indicates whether you want to route traffic on the internet or in an Amazon VPC.">
                  <Tiles columns={2} value={type} onChange={({ detail }) => setType(detail.value as ZoneType)} items={[
                    { value: "public", label: "Public hosted zone", description: "Resolves DNS queries over the internet.", disabled: pending },
                    { value: "private", label: "Private hosted zone", description: "Intended for DNS queries within an Amazon VPC.", disabled: pending },
                  ]} />
                </FormField>
                {type === "private" && <Alert type="info">VPC associations are unavailable in this console.</Alert>}
              </>}
              <div id="tier"><FormField label="Tier" description="Choose the tier for this hosted zone. Advanced offers additional features to protect your hosted zone from risky changes">
                <Tiles columns={2} value={tier} onChange={({ detail }) => setTier(detail.value as ZoneTier)} items={[
                  { value: "standard", label: "Standard", description: "Base tier for DNS management, with record protection and name server integrity checks in AWS.", disabled: pending },
                  { value: "advanced", label: "Advanced", description: "Adds deletion guardrails and extended change history in AWS.", disabled: pending },
                ]} />
              </FormField></div>
            </SpaceBetween>
          </Container>
          <Container header={<Header variant="h2" description="Use tags to organize and identify hosted zones.">Tags</Header>}>
            <SpaceBetween size="m">
              {zone ? (zone.tags.length ? zone.tags.map(tag => <div key={tag.id}>{tag.key}: {tag.value || "—"}</div>) : "No tags") : <>
                {!tags.length && <Box color="text-body-secondary">No tags associated with this hosted zone.</Box>}
                {tags.map((tag, index) => <div className={styles.tagRow} key={tag.id}>
                  <FormField label="Key" errorText={validatedTags.includes(tag.id) ? tagErrors[index] : undefined}><Input ariaLabel={`Tag ${index + 1} key`} value={tag.key} disabled={pending} nativeInputAttributes={{ maxLength: 128 }} onChange={({ detail }) => updateTag(tag.id, "key", detail.value)} /></FormField>
                  <FormField label={<>Value <i>– optional</i></>}><Input ariaLabel={`Tag ${index + 1} value`} value={tag.value} disabled={pending} nativeInputAttributes={{ maxLength: 256 }} onChange={({ detail }) => updateTag(tag.id, "value", detail.value)} /></FormField>
                  <Box padding={{ top: "m" }}><Button formAction="none" disabled={pending} ariaLabel={`Remove tag ${index + 1}`} onClick={() => {
                    setError("");
                    setTags(current => current.filter(item => item.id !== tag.id));
                  }}>Remove</Button></Box>
                </div>)}
                <Button formAction="none" disabled={pending || tags.length >= maxTags} onClick={() => {
                  const id = nextTagId.current++;
                  setTags(current => [...current, { id, key: "", value: "" }]);
                }}>Add tag</Button>
                <Box color="text-body-secondary">You can add upto {maxTags - tags.length} more tags</Box>
              </>}
            </SpaceBetween>
          </Container>
        </SpaceBetween>
      </Form>
    </form>
  );
}
