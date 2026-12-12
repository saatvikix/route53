"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Container, Form, FormField, Header, Input, SpaceBetween } from "@cloudscape-design/components";
import ConsoleTheme from "@/components/layout/ConsoleLayout/ConsoleTheme";
import { login, me } from "./api";
import styles from "./AuthForm.module.css";

export default function AuthForm({ signup = false, next }: { signup?: boolean; next?: string }) {
  const router = useRouter();
  const [name, setName] = useState(signup ? "" : "Demo Account");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    if (!name.trim()) { setError("Enter a name."); return; }
    setError("");
    if (signup) {
      window.localStorage.setItem("route53-demo-display-name", name.trim());
      router.push("/login?profile=created");
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      await login(name.trim());
      await me();
      const target = new URL(next || "/dashboard", window.location.origin);
      const destination = target.origin === window.location.origin && !/^\/(?:\/|login(?:\/|$)|signup(?:\/|$))/.test(target.pathname)
        ? target.pathname + target.search + target.hash : "/dashboard";
      router.replace(destination);
    } catch (error) {
      setError((error as Error).message);
      pending.current = false;
      setBusy(false);
    }
  }
  return <div className={styles.screen}>
    <ConsoleTheme />
    <header>Route 53 <strong>Demo</strong></header>
    <main className={styles.panel}>
      <Container header={<Header variant="h1">{signup ? "Create a demo profile" : "Sign in to Route 53 Demo"}</Header>}>
        <form onSubmit={submit}><Form errorText={error || undefined}>
          <SpaceBetween size="m">
            <p>{signup ? "Choose a fictional display name. This profile is stored in this browser. Everyone signs in to the same seeded Demo Account." : "Sign in with the shared Demo Account for this educational console."}</p>
            <FormField label={signup ? "Demo display name" : "Account name"}>
              <Input value={name} disabled={busy} nativeInputAttributes={{ maxLength: 100 }} onChange={({ detail }) => { setName(detail.value); setError(""); }} />
            </FormField>
            <Button fullWidth variant="primary" loading={busy}>{signup ? "Create demo profile" : "Sign in"}</Button>
            {signup ? <p>Already signed up? <Link href="/login">Sign in</Link></p> : <Link href="/signup">Create a demo profile</Link>}
          </SpaceBetween>
        </Form></form>
      </Container>
    </main>
    <footer>Educational Route 53 console</footer>
  </div>;
}
