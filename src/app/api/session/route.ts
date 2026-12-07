import { NextResponse } from "next/server";
import { OWNER_HANDLE } from "@/lib/owner";
import { SESSION_COOKIE, checkOwnerLogin, getUserByHandle, sessionValue } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const p = (payload ?? {}) as { handle?: unknown; username?: unknown; password?: unknown };
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const handle = str(p.handle).trim();

  if (handle === OWNER_HANDLE && !checkOwnerLogin(str(p.username).trim(), str(p.password))) {
    return Response.json({ error: "Wrong username or password" }, { status: 401 });
  }

  const user = await getUserByHandle(handle);
  if (!user) return Response.json({ error: "Unknown person" }, { status: 404 });

  const response = NextResponse.json({ user });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: sessionValue(user.handle),
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
