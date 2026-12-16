import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { OWNER_HANDLE } from "@/lib/owner";

export const SESSION_COOKIE = "desk_session";
/** Owner login. Without OWNER_PASSWORD set on the server, nobody can log in. */
const OWNER_USERNAME = process.env.OWNER_USERNAME || "mayaking";

export type Owner = { id: number; handle: string; name: string; accent: string; avatarUrl: string | null };

function safeEqual(a: string, b: string): boolean {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** Signed cookie value; it changes when OWNER_PASSWORD changes, which logs everyone out. */
export function sessionValue(): string | null {
  const password = process.env.OWNER_PASSWORD;
  return password ? createHmac("sha256", password).update(`session:${OWNER_HANDLE}`).digest("hex") : null;
}

export function checkOwnerLogin(username: string, password: string): boolean {
  const expected = process.env.OWNER_PASSWORD;
  if (!expected) return false;
  const userOk = safeEqual(username, OWNER_USERNAME);
  const passOk = safeEqual(password, expected);
  return userOk && passOk;
}

/** OPEN_ACCESS=1 suspends the password wall: everyone is the owner (for live demos). Remove it to restore the login. */
const openAccess = () => process.env.OPEN_ACCESS === "1";

/** The logged-in shop owner, or null. Guards every page and owner API. */
export async function getOwner(): Promise<Owner | null> {
  if (!openAccess()) {
    const expected = sessionValue();
    const value = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!expected || !value || !safeEqual(value, expected)) return null;
  }
  await ensureSeed();
  const [owner] = await db
    .select({ id: users.id, handle: users.handle, name: users.name, accent: users.accent, avatarUrl: users.avatarUrl })
    .from(users)
    .where(eq(users.handle, OWNER_HANDLE))
    .limit(1);
  return owner ?? null;
}

export const ownerOnly = () => Response.json({ error: "Shop owner login required." }, { status: 401 });

/** For the agent pipeline. With AGENT_TOKEN unset, agent routes are open (local dev only). */
export function agentAuthorized(request: Request): boolean {
  const token = process.env.AGENT_TOKEN;
  return !token || request.headers.get("authorization") === `Bearer ${token}`;
}
