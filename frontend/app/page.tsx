"use client";

import { useState, useEffect } from "react";

import {
  Container,
  Header,
  StatusIndicator,
  SpaceBetween,
} from "@cloudscape-design/components";

export default function Home() {
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/health`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("API unavailable");
        }

        return response.json();
      })
      .then((data) => setStatus(data.status))
      .catch(() => setStatus("error"));
  }, []);

  return (
    <main style={{ padding: "32px" }}>
      <Container
        header={
          <Header variant="h1">
            Amazon Route 53 Clone
          </Header>
        }
      >
        <SpaceBetween size="m">
          <StatusIndicator type="success">
            Frontend running
          </StatusIndicator>

          <StatusIndicator
            type={
              status === "healthy"
                ? "success"
                : status === "loading"
                ? "loading"
                : "error"
            }
          >
            Backend: {status}
          </StatusIndicator>
        </SpaceBetween>
      </Container>
    </main>
  );
}