"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Box, Button, FormField, Input, Pagination, Spinner, Table, TextFilter } from "@cloudscape-design/components";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import styles from "./dashboard.module.css";
import { listZones } from "@/features/hosted-zones/api";
import { useZoneRequest } from "@/features/hosted-zones/useZoneRequest";

const sections = [
  ["Availability monitoring", "Health checks monitor your applications and web resources to see how they respond.", "Create health check", "/health-checks"],
  ["Traffic management", "Manage how Route 53 routes traffic to your application endpoints.", "Create policy", "/traffic-policies"],
];
export default function Dashboard() {
  const router = useRouter();
  const [domain, setDomain] = useState("");
  const [checked, setChecked] = useState(false);
  const [filter, setFilter] = useState("");
  const load = useCallback((signal: AbortSignal) => listZones(new URLSearchParams({ page_size: "1" }), signal), []);
  const { data, error, loading, refresh } = useZoneRequest(load);
  return <SpaceBetween size="m">
    <Header variant="h1">Route 53 Dashboard</Header>
    <Container><div className={styles.services}>
      <section className={styles.section}>
        <h2>DNS management</h2>
        {loading ? <p role="status"><Spinner /> Loading hosted zones</p>
          : error ? <><p role="alert">{error}</p><Button onClick={refresh}>Retry</Button></>
          : data?.total ? <Link className={styles.metric} href="/hosted-zones"><strong>{data.total}</strong>Hosted zones</Link>
          : <><p>A hosted zone tells Route 53 how to respond to DNS queries for a domain such as example.com.</p>
            <Button onClick={() => router.push("/hosted-zones/create")}>Create hosted zone</Button></>}
      </section>
      {sections.map(([title, description, label, href]) =>
        <section className={styles.section} key={href}><h2>{title}</h2><p>{description}</p><Button onClick={() => router.push(href)}>{label}</Button></section>)}
      <section className={styles.section}><h2>Domain registration</h2><p>Domain registration is unavailable in this console.</p>
        <Button onClick={() => router.push("/registered-domains")}>Registered domains</Button></section>
    </div></Container>
    <Container header={<Header variant="h2">Register domain</Header>}>
      <SpaceBetween size="s">
        <FormField stretch description="Find and register an available domain, or transfer your existing domains to Route 53."
          constraintText="Each label between dots can be up to 63 characters. Use letters, digits, or hyphens, and begin and end each label with a letter or digit. Maximum 253 characters, including dots.">
          <Input ariaLabel="Domain name" placeholder="Enter a domain name" value={domain} onChange={({ detail }) => { setDomain(detail.value); setChecked(false); }} />
        </FormField>
        <Button disabled={!domain.trim()} onClick={() => setChecked(true)}>Check</Button>
        {checked && <div role="status">Domain availability lookup is unavailable in this demo.</div>}
      </SpaceBetween>
    </Container>
    <Table items={[]} header={<Header variant="h2" actions={<Button iconName="refresh" ariaLabel="Refresh notifications"
      disabled disabledReason="Notifications are not connected to a backend service." />}>Notifications</Header>}
      filter={<div className={styles.notificationFilter}><TextFilter filteringText={filter} filteringPlaceholder="Filter notifications"
        filteringAriaLabel="Filter notifications" onChange={({ detail }) => setFilter(detail.filteringText)} /></div>}
      pagination={<Pagination currentPageIndex={1} pagesCount={1} ariaLabels={{ nextPageLabel: "Next page", previousPageLabel: "Previous page", pageLabel: n => `Page ${n}` }} />}
      columnDefinitions={["Resource", "Status", "Last update"].map(header => ({ id: header, header, cell: () => null }))}
      empty={<Box textAlign="center" padding="m">No notifications to display</Box>} />
  </SpaceBetween>;
}
