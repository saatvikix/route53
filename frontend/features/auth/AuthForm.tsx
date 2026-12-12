
"use client";

import {
    useRef,
    useState,
    type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
    login,
    signup as createAccount,
    me,
} from "./api";

import styles from "./AuthForm.module.css";


interface AuthFormProps {
    signup?: boolean;
    next?: string;
    initialEmail?: string;
    registered?: boolean;
}


export default function AuthForm({
    signup = false,
    next,
    initialEmail = "",
    registered = false,
}: AuthFormProps) {

    const router = useRouter();

    const [email, setEmail] = useState(initialEmail);
    const [name, setName] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] =
        useState("");

    const [showPassword, setShowPassword] =
        useState(false);

    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const pending = useRef(false);


    async function submit(
        event: FormEvent<HTMLFormElement>
    ) {

        event.preventDefault();

        if (pending.current) return;

        setError("");

        const emailAddress = email.trim().toLowerCase();
        const accountName = name.trim();

        if (!emailAddress) {
            setError("Enter your email address.");
            return;
        }

        if (signup && !accountName) {
            setError("Enter an account name.");
            return;
        }

        if (!password) {
            setError("Enter your password.");
            return;
        }

        if (signup && password.length < 8) {

            setError(
                "Your password must contain at least 8 characters."
            );

            return;
        }

        if (signup && password !== confirmPassword) {

            setError("Passwords do not match.");

            return;
        }

        pending.current = true;
        setBusy(true);

        try {

            if (signup) {

                await createAccount(
                    emailAddress,
                    accountName,
                    password
                );

                router.push(
                    "/login?registered=true&email=" +
                    encodeURIComponent(emailAddress)
                );

                return;
            }

            await login(
                emailAddress,
                password
            );

            await me();

            const target = new URL(
                next || "/dashboard",
                window.location.origin
            );

            const safeTarget =
                target.origin === window.location.origin &&
                !/^\/(?:\/|login(?:\/|$)|signup(?:\/|$))/.test(
                    target.pathname
                );

            const destination = safeTarget
                ? target.pathname + target.search + target.hash
                : "/dashboard";

            window.location.assign(destination);

        } catch (error) {

            setError(
                error instanceof Error
                    ? error.message
                    : "Something went wrong."
            );

        } finally {

            pending.current = false;
            setBusy(false);

        }
    }


    return (

        <div className={styles.screen}>

            <header className={styles.brand}>
                Route 53
            </header>

            <main className={styles.panel}>

                <section className={styles.card}>

                    <h1>
                        {signup
                            ? "Create an account"
                            : "Sign in"}
                    </h1>

                    {registered && !signup && (

                        <div
                            className={styles.success}
                            role="status"
                        >
                            Your account has been created.
                            Sign in to continue.
                        </div>

                    )}

                    {error && (

                        <div
                            className={styles.error}
                            role="alert"
                        >
                            {error}
                        </div>

                    )}

                    <form onSubmit={submit}>

                        <div className={styles.field}>

                            <label htmlFor="email">
                                Email address
                            </label>

                            <input
                                id="email"
                                type="email"
                                value={email}
                                maxLength={254}
                                autoComplete="username"
                                placeholder="name@example.com"
                                required
                                disabled={busy}
                                onChange={(event) => {
                                    setEmail(event.target.value);
                                    setError("");
                                }}
                            />

                        </div>

                        {signup && (

                            <div className={styles.field}>

                                <label htmlFor="account-name">
                                    Account name
                                </label>

                                <input
                                    id="account-name"
                                    type="text"
                                    value={name}
                                    maxLength={100}
                                    autoComplete="organization"
                                    placeholder="Enter account name"
                                    required
                                    disabled={busy}
                                    onChange={(event) => {
                                        setName(event.target.value);
                                        setError("");
                                    }}
                                />

                                <small>
                                    This name identifies your account.
                                </small>

                            </div>

                        )}

                        <div className={styles.field}>

                            <label htmlFor="password">
                                Password
                            </label>

                            <div className={styles.passwordRow}>

                                <input
                                    id="password"
                                    type={
                                        showPassword
                                            ? "text"
                                            : "password"
                                    }
                                    value={password}
                                    maxLength={128}
                                    autoComplete={
                                        signup
                                            ? "new-password"
                                            : "current-password"
                                    }
                                    placeholder="Enter password"
                                    required
                                    disabled={busy}
                                    onChange={(event) => {
                                        setPassword(
                                            event.target.value
                                        );
                                        setError("");
                                    }}
                                />

                                <button
                                    type="button"
                                    className={styles.showButton}
                                    onClick={() =>
                                        setShowPassword(
                                            value => !value
                                        )
                                    }
                                >
                                    {showPassword
                                        ? "Hide"
                                        : "Show"}
                                </button>

                            </div>

                            {signup && (

                                <small>
                                    At least 8 characters.
                                </small>

                            )}

                        </div>

                        {signup && (

                            <div className={styles.field}>

                                <label htmlFor="confirm-password">
                                    Confirm password
                                </label>

                                <input
                                    id="confirm-password"
                                    type={
                                        showPassword
                                            ? "text"
                                            : "password"
                                    }
                                    value={confirmPassword}
                                    maxLength={128}
                                    autoComplete="new-password"
                                    placeholder="Confirm password"
                                    required
                                    disabled={busy}
                                    onChange={(event) => {
                                        setConfirmPassword(
                                            event.target.value
                                        );
                                        setError("");
                                    }}
                                />

                            </div>

                        )}

                        <button
                            type="submit"
                            className={styles.primaryButton}
                            disabled={busy}
                        >
                            {busy
                                ? "Please wait..."
                                : signup
                                    ? "Create account"
                                    : "Sign in"}
                        </button>

                    </form>

                    <div className={styles.separator} />

                    {signup ? (

                        <p className={styles.switchText}>
                            Already have an account?{" "}
                            <Link href="/login">
                                Sign in
                            </Link>
                        </p>

                    ) : (

                        <>

                            <p className={styles.switchText}>
                                New to Route 53?
                            </p>

                            <Link
                                href="/signup"
                                className={styles.secondaryButton}
                            >
                                Create an account
                            </Link>

                        </>

                    )}

                </section>

            </main>

            <footer className={styles.footer}>
                Independent educational project.
                Not affiliated with AWS.
                Use a password unique to this application.
            </footer>

        </div>
    );
}
