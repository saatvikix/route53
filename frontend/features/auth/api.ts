import { request } from "@/lib/api";

export interface Account {
  id: string;
  account_id: string;
  account_name: string;
  account_color: string | null;
  credits_remaining: number;
  days_remaining: number | null;
  trial_expires_at: string | null;
  created_at: string;
}
export const me = (signal?: AbortSignal) => request<Account>("/api/auth/me", { signal });
export const login = (account_name: string) => request<{ message: string; user: Account }>("/api/auth/login", {
  method: "POST", body: JSON.stringify({ account_name }),
});
export const logout = () => request<{ message: string }>("/api/auth/logout", { method: "POST" });
