"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Spinner } from "@cloudscape-design/components";
import { ApiError } from "@/lib/api";
import { me, logout, type Account } from "./api";

const Session = createContext<{ account: Account; signOut: () => Promise<void> } | null>(null);
export const useSession = () => useContext(Session)!;

export default function SessionGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [account, setAccount] = useState<Account>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const expire = () => {
      setAccount(undefined);
      const next = window.location.pathname + window.location.search;
      router.replace("/login?next=" + encodeURIComponent(next));
    };
    window.addEventListener("session-expired", expire);
    me(controller.signal).then(user => {
      if (!controller.signal.aborted) setAccount(user);
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) expire();
      else setError(error.message);
    });
    return () => {
      controller.abort();
      window.removeEventListener("session-expired", expire);
    };
  }, [retry, router]);

  if (error) return <Box padding="l"><Alert type="error" header="Could not check your session"
    action={<Button onClick={() => { setError(""); setRetry(value => value + 1); }}>Retry</Button>}>{error}</Alert></Box>;
  if (!account) return <Box padding="l"><span role="status"><Spinner /> Checking your session…</span></Box>;
  return <Session.Provider value={{ account, signOut: async () => {
    await logout();
    setAccount(undefined);
    router.replace("/login");
  } }}>{children}</Session.Provider>;
}
