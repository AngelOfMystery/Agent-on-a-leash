"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { CUSTOMER_HANDLE, OWNER_HANDLE } from "@/lib/owner";
import type { PublicUser } from "@/lib/types";

type UserSwitcherProps = {
  viewer: PublicUser;
  people: PublicUser[];
  compact?: boolean;
  direction?: "up" | "down";
};

/**
 * A cookie picks which persona you are browsing as. Customers and demo personas
 * switch freely; the shop owner's account needs a username and password.
 */
export function UserSwitcher({
  viewer,
  people,
  compact = false,
  direction = "up",
}: UserSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function switchTo(handle: string, credentials?: { username: string; password: string }) {
    if (handle === viewer.handle) {
      setOpen(false);
      return;
    }
    if (handle === OWNER_HANDLE && !credentials) {
      setLoginOpen(true);
      return;
    }
    setPending(handle);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, ...credentials }),
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        toast(data.error ?? "Could not switch personas.", "error");
        setPending(null);
        return;
      }
      toast(`Browsing as @${handle}`, "success");
      window.location.reload();
    } catch {
      toast("Network hiccup — try again.", "error");
      setPending(null);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Switch demo persona"
        className={`flex items-center gap-2.5 rounded-2xl border border-transparent text-left transition hover:border-line hover:bg-card ${
          compact ? "w-auto px-1.5 py-1" : "w-full px-2 py-2"
        } ${open ? "border-line bg-card" : ""}`}
      >
        <Avatar user={viewer} size={compact ? 32 : 38} />
        {!compact && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-semibold leading-tight">
              {viewer.name}
            </span>
            <span className="block truncate text-[12px] text-muted">@{viewer.handle}</span>
          </span>
        )}
        <ChevronDownIcon
          size={14}
          className={`ml-auto text-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          className={`absolute z-50 w-[268px] max-w-[calc(100vw-24px)] overflow-hidden rounded-3xl border border-line bg-card p-2 shadow-[var(--shadow-lift)] ${
            direction === "up"
              ? "bottom-[calc(100%+10px)] left-0"
              : "right-0 top-[calc(100%+8px)]"
          }`}
        >
          <p className="px-3 pb-1.5 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
            Demo personas
          </p>
          <div className="thin-scroll max-h-[300px] overflow-y-auto">
            {people.map((person) => {
              const active = person.handle === viewer.handle;
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => switchTo(person.handle)}
                  disabled={pending !== null}
                  className={`flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left transition hover:bg-paper ${
                    active ? "bg-paper/80" : ""
                  } ${pending ? "opacity-60" : ""}`}
                >
                  <Avatar user={person} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold leading-tight">
                      {person.name}
                    </span>
                    <span className="block truncate text-[11.5px] text-muted">
                      @{person.handle}
                      {person.handle === OWNER_HANDLE && " · shop owner 🔒"}
                      {person.handle === CUSTOMER_HANDLE && " · customer"}
                    </span>
                  </span>
                  {active && <CheckIcon size={15} className="text-moss" />}
                  {pending === person.handle && (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line-strong border-t-moss" />
                  )}
                </button>
              );
            })}
          </div>
          {loginOpen ? (
            <form
              className="mt-1 space-y-2 border-t border-line px-2.5 pb-2 pt-3"
              onSubmit={(event) => {
                event.preventDefault();
                void switchTo(OWNER_HANDLE, { username, password });
              }}
            >
              <p className="text-[12px] font-semibold">Shop owner login</p>
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Username"
                autoComplete="username"
                autoFocus
                className="w-full rounded-xl border border-line bg-paper px-3 py-1.5 text-[13px] outline-none focus:border-line-strong"
              />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                className="w-full rounded-xl border border-line bg-paper px-3 py-1.5 text-[13px] outline-none focus:border-line-strong"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={pending !== null || !username || !password}
                  className="flex-1 rounded-xl bg-ink px-3 py-1.5 text-[12.5px] font-semibold text-paper disabled:opacity-50"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => setLoginOpen(false)}
                  className="rounded-xl px-3 py-1.5 text-[12.5px] text-muted hover:bg-paper"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <p className="px-3 pb-1.5 pt-2 text-[11px] leading-snug text-muted">
              Only the shop owner can approve AI replies, and needs a password.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
