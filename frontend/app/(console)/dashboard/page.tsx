"use client";
import Link from "next/link";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import styles from "./dashboard.module.css";

const sections = [
  ["DNS management", "A hosted zone tells Route 53 how to respond to DNS queries for a domain such as example.com.", "Hosted zones", "/hosted-zones"],
  ["Availability monitoring", "Health checks monitor your applications and web resources to see how they respond.", "Health checks", "/health-checks"],
  ["Traffic management", "Manage how Route 53 routes traffic to your application endpoints.", "Traffic policies", "/traffic-policies"],
  ["Domain registration", "View the domains registered with Route 53.", "Registered domains", "/registered-domains"],
];
export default function Dashboard() {
  return <SpaceBetween size="m">
    <Header variant="h1">Route 53 Dashboard</Header>
    <Container><ColumnLayout columns={4}>{sections.map(([title, description, label, href]) =>
      <div className={styles.section} key={href}><h2>{title}</h2><p>{description}</p><Link href={href}>{label}</Link></div>
    )}</ColumnLayout></Container>
  </SpaceBetween>;
}
