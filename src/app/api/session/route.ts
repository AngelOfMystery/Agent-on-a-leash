import { NextResponse } from "next/server";
import { SESSION_COOKIE, checkOwnerLogin, sessionValue } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Owner login: { username, password } */
export async function POST(request: Request) {
  const p = (await request.json().catch(() => null)) as { username?: unknown; password?: unknown } | null;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const value = sessionValue();
  if (!value || !checkOwnerLogin(str(p?.username).trim(), str(p?.password))) {
    return Response.json({ error: "Wrong username or password" }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set({ name: SESSION_COOKIE, value, httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return response;
}

/** Log out. */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
