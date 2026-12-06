"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
export function ApplicationForm() {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/organizers/application", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileUrl: data.get("profileUrl"),
          eventPlans: data.get("eventPlans"),
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.error ?? "Please try again.");
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <h1>Your organizer application</h1>
      <p>
        Tell us about the events you plan to organize. We’ll review this
        alongside your name and verified email. Do not include identity
        documents, bank details or private attendee information.
      </p>
      <label>
        Public website or social profile
        <input
          name="profileUrl"
          type="url"
          placeholder="https://…"
          required
          maxLength={500}
        />
      </label>
      <label>
        Planned events
        <textarea
          name="eventPlans"
          required
          minLength={20}
          maxLength={2000}
          rows={6}
        />
        <small>
          20–2,000 characters. Include the kind of events and where you plan to
          host them.
        </small>
      </label>
      <p>
        Check your details before submitting. Submitted applications cannot be
        edited online.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="button" disabled={busy}>
        {busy ? "Submitting…" : "Submit for review"}
      </button>
    </form>
  );
}
