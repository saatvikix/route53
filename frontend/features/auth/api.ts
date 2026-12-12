
import { request } from "@/lib/api";

export interface Account {
    id: string;
    account_id: string;
    account_name: string;
    email: string;
    account_color: string | null;
    credits_remaining: number;
    days_remaining: number | null;
    trial_expires_at: string | null;
    created_at: string;
}

export const signup = (
    email: string,
    account_name: string,
    password: string
) =>
    request<Account>("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({
            email,
            account_name,
            password,
        }),
    });

export const login = (
    email: string,
    password: string
) =>
    request<{
        message: string;
        user: Account;
    }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
            email,
            password,
        }),
    });

export const me = (signal?: AbortSignal) =>
    request<Account>("/api/auth/me", {
        signal,
    });

export const logout = () =>
    request<{ message: string }>(
        "/api/auth/logout",
        {
            method: "POST",
        }
    );
