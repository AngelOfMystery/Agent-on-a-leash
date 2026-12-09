"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Password wall in front of every page. */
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
        body: JSON.stringify({ username, password }),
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
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-3 px-6 py-24">
      <p className="text-center text-[10px] font-bold uppercase tracking-[0.2em] text-moss">Review desk</p>
      <p className="text-center font-display text-2xl text-ink">Shop owner login</p>
      <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" autoComplete="username" autoFocus className={input} />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" className={input} />
      {error && <p className="text-sm text-clay">{error}</p>}
      <button type="submit" disabled={busy || !username || !password} className="w-full rounded-full bg-moss px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
        {busy ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}

export function LogoutButton() {
  async function logout() {
    await fetch("/api/session", { method: "DELETE" });
    window.location.reload();
  }
  return (
    <button type="button" onClick={() => void logout()} className="text-[12px] text-muted hover:text-ink">
      Log out
    </button>
  );
}

/** Re-fetches the server data so new comments and agent suggestions show up without a reload. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      // Don't yank the page while the owner is typing a reply or an edit.
      const tag = document.activeElement?.tagName;
      if (tag !== "TEXTAREA" && tag !== "INPUT") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
