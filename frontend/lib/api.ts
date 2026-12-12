export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  if (typeof options?.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch(base + path, {
      cache: "no-store",
      credentials: "include",
      ...options,
      headers,
    });
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new Error("Could not reach the Route 53 API. Check that the backend is running.");
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/api/auth/")) window.dispatchEvent(new Event("session-expired"));
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = Array.isArray(detail)
      ? detail.map(item => {
          const field = item.loc?.slice(1).join(".");
          return [field, item.msg].filter(Boolean).join(": ");
        }).join(" Â· ")
      : typeof detail === "string" ? detail : "";
    throw new ApiError(response.status, message || `Route 53 request failed (HTTP ${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

let revision = 0;
const listeners = new Set<() => void>();
export const zoneRevision = () => revision;
export function subscribeToZoneChanges(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export async function mutate<T>(path: string, options: RequestInit) {
  const data = await request<T>(path, options);
  revision++;
  listeners.forEach(listener => listener());
  return data;
}
