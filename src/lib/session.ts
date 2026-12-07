import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { CUSTOMER_HANDLE, OWNER_HANDLE } from "@/lib/owner";
import type { PublicUser } from "@/lib/types";

export const SESSION_COOKIE = "murmur_session";
export const DEFAULT_HANDLE = CUSTOMER_HANDLE;
/** Owner login. Without OWNER_PASSWORD set on the server, nobody can log in as the owner. */
const OWNER_USERNAME = process.env.OWNER_USERNAME || "mayaking";

function safeEqual(a: string, b: string): boolean {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function ownerSignature(): string | null {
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

/** Cookie value for a session. The owner's is signed so it cannot be forged by editing the cookie. */
export function sessionValue(handle: string): string {
  return handle === OWNER_HANDLE ? `${handle}.${ownerSignature()}` : handle;
}

function handleFromCookie(value: string | undefined): string {
  if (!value) return DEFAULT_HANDLE;
  const [handle, signature] = value.split(".", 2);
  if (handle !== OWNER_HANDLE) return handle;
  const expected = ownerSignature();
  return expected && signature && safeEqual(signature, expected) ? handle : DEFAULT_HANDLE;
}

const userFields = {
  id: users.id,
  handle: users.handle,
  name: users.name,
  bio: users.bio,
  location: users.location,
  website: users.website,
  accent: users.accent,
  avatarUrl: users.avatarUrl,
};

export async function getCurrentUser(): Promise<PublicUser> {
  await ensureSeed();
  const store = await cookies();
  const handle = handleFromCookie(store.get(SESSION_COOKIE)?.value?.trim());

  const [found] = await db
    .select(userFields)
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);
  if (found) return found;

  const [fallback] = await db
    .select(userFields)
    .from(users)
    .where(eq(users.handle, DEFAULT_HANDLE))
    .limit(1);

  if (!fallback) {
    throw new Error("No demo users found. Seed the database before loading Murmur.");
  }
  return fallback;
}

export async function getAllUsers(): Promise<PublicUser[]> {
  await ensureSeed();
  return db.select(userFields).from(users).orderBy(users.id);
}

export async function getUserByHandle(handle: string): Promise<PublicUser | null> {
  await ensureSeed();
  const [found] = await db
    .select(userFields)
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);
  return found ?? null;
}

/** The logged-in shop owner, or null for anyone else. Guards the owner dashboard and its API. */
export async function getOwner(): Promise<PublicUser | null> {
  const viewer = await getCurrentUser();
  return viewer.handle === OWNER_HANDLE ? viewer : null;
}

export const ownerOnly = () =>
  Response.json({ error: "Shop owner login required." }, { status: 401 });
