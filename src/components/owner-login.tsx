"use client";

import { useState } from "react";
import { OWNER_HANDLE } from "@/lib/owner";

/** Password wall for the shop owner dashboard. */
export function OwnerLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: OWNER_HANDLE, username, password }),
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setError(data.error ?? "Login failed.");
        setBusy(false);
        return;
      }
      window.location.reload();
    } catch {
      setError("Network hiccup — try again.");
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-xl border border-line bg-paper px-3 py-2 text-[14px] outline-none focus:border-line-strong";
  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-3 px-6 py-16">
      <p className="text-center font-display text-2xl text-ink">Shop owner dashboard</p>
      <p className="text-center text-sm text-muted">Log in to manage the agent.</p>
      <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" autoComplete="username" autoFocus className={input} />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" className={input} />
      {error && <p className="text-sm text-clay">{error}</p>}
      <button type="submit" disabled={busy || !username || !password} className="w-full rounded-full bg-moss px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
        {busy ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
