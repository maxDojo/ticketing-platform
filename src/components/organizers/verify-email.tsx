"use client";
import { useState } from "react";
import Link from "next/link";
export function VerifyEmail() {
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(false),
    [error, setError] = useState("");
  async function verify() {
    setBusy(true);
    setError("");
    try {
      const token = decodeURIComponent(window.location.hash.slice(1));
      const response = await fetch("/api/organizers/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", token }),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok)
        throw new Error(
          "This link could not be verified. Try again or request a new link.",
        );
      window.history.replaceState(null, "", window.location.pathname);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to verify your email.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <h1>{done ? "Email verified" : "Verify your email"}</h1>
      <p>
        {done
          ? "Sign in to set up your authenticator and complete your organizer application."
          : "Confirm your email to continue. Organizer approval is a separate review."}
      </p>
      {!done && (
        <button className="button" disabled={busy} onClick={verify}>
          {busy ? "Verifying…" : "Verify email"}
        </button>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <Link href="/admin/sign-in">Sign in</Link>
      <Link href="/organizers/signup">Request a new verification link</Link>
    </div>
  );
}
