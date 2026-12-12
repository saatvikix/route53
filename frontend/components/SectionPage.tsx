"use client";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";

export default function SectionPage({ title }: { title: string }) {
  return <SpaceBetween size="m">
    <Header variant="h1">{title}</Header>
    <Container>{title} is not configured in this demo.</Container>
  </SpaceBetween>;
}
