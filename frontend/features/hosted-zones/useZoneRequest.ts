"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { subscribeToZoneChanges, zoneRevision } from "@/lib/api";

const initialRevision = () => 0;

export function useZoneRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const mutation = useSyncExternalStore(subscribeToZoneChanges, zoneRevision, initialRevision);
  const [result, setResult] = useState<{
    load: typeof load;
    revision: number;
    mutation: number;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      data => { if (!controller.signal.aborted) setResult({ load, revision, mutation, data }); },
      (error: Error) => { if (!controller.signal.aborted) setResult({ load, revision, mutation, error: error.message }); },
    );
    return () => controller.abort();
  }, [load, revision, mutation]);
  const current = result?.load === load ? result : undefined;
  const fresh = current?.revision === revision && current.mutation === mutation;
  return {
    data: current?.data,
    error: fresh ? current.error : undefined,
    loading: !fresh,
    refresh: () => setRevision(value => value + 1),
  };
}
