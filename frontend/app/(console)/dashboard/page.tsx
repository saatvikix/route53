"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Box, Button, FormField, Input, Table } from "@cloudscape-design/components";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import styles from "./dashboard.module.css";

const sections = [
  ["DNS management", "A hosted zone tells Route 53 how to respond to DNS queries for a domain such as example.com.", "Create hosted zone", "/hosted-zones/create"],
  ["Availability monitoring", "Health checks monitor your applications and web resources to see how they respond.", "Create health check", "/health-checks"],
  ["Traffic management", "Manage how Route 53 routes traffic to your application endpoints.", "Create policy", "/traffic-policies"],
  ["Domain registration", "View the domain registration section for Route 53.", "Registered domains", "/registered-domains"],
];
export default function Dashboard() {
  const router = useRouter();
  const [domain, setDomain] = useState("");
  const [checked, setChecked] = useState(false);
  return <SpaceBetween size="m">
    <Header variant="h1">Route 53 Dashboard</Header>
    <Container><ColumnLayout columns={4}>{sections.map(([title, description, label, href]) =>
      <div className={styles.section} key={href}><h2>{title}</h2><p>{description}</p><Button onClick={() => router.push(href)}>{label}</Button></div>
    )}</ColumnLayout></Container>
    <Container header={<Header variant="h2">Register domain</Header>}>
      <SpaceBetween size="s">
        <FormField label="Domain name" description="Check whether domain availability lookup is available for this console.">
          <Input placeholder="Enter a domain name" value={domain} onChange={({ detail }) => { setDomain(detail.value); setChecked(false); }} />
        </FormField>
        <Button disabled={!domain.trim()} onClick={() => setChecked(true)}>Check</Button>
        {checked && <div role="status">Domain availability lookup is unavailable in this demo.</div>}
      </SpaceBetween>
    </Container>
    <Table items={[]} header={<Header variant="h2">Notifications</Header>}
      columnDefinitions={["Resource", "Status", "Last update"].map(header => ({ id: header, header, cell: () => null }))}
      empty={<Box textAlign="center" padding="m">No notifications to display</Box>} />
  </SpaceBetween>;
}
