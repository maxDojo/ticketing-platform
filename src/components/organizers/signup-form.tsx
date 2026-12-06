"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
export function SignupForm() {
  const [resend, setResend] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      data = new FormData(form);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/organizers/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          resend
            ? { action: "resend", email: data.get("email") }
            : {
                action: "signup",
                name: data.get("name"),
                email: data.get("email"),
                password: data.get("password"),
              },
        ),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.error ?? "Please try again.");
      }
      form.reset();
      setMessage(
        "If this address is eligible, a verification link has been prepared. Verify your email, then sign in to continue. Already registered? Sign in with your existing password.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <h1>{resend ? "Request a new link" : "Become an organizer"}</h1>
      <p>
        Create your individual account, verify your email and secure it with an
        authenticator. We’ll review your profile and event plans before you can
        manage events.
      </p>
      {!resend && (
        <label>
          Your name
          <input name="name" autoComplete="name" required maxLength={200} />
        </label>
      )}
      <label>
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={320}
        />
      </label>
      {!resend && (
        <>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={14}
              maxLength={128}
              aria-describedby="signup-password-help"
            />
          </label>
          <small id="signup-password-help">
            Use a unique password of 14–128 characters.
          </small>
        </>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="button" disabled={busy}>
        {busy
          ? "Please wait…"
          : resend
            ? "Send verification link"
            : "Create account"}
      </button>
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={() => {
          setResend(!resend);
          setMessage("");
          setError("");
        }}
      >
        {resend ? "Create an account" : "Need another verification link?"}
      </button>
      <Link href="/admin/sign-in">Already have an account? Sign in</Link>
    </form>
  );
}
