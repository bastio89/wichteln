import "server-only";
import { cookies } from "next/headers";
import { appOrigin } from "./auth";
import { sign, unsign } from "./crypto";

const COOKIE = "ww_wa";

export async function rp() {
  const origin = await appOrigin();
  return { origin, rpID: new URL(origin).hostname, rpName: "Wichtelwerk" };
}

export async function storeChallenge(kind: "reg" | "auth", challenge: string) {
  const jar = await cookies();
  const payload = JSON.stringify({ kind, challenge, exp: Date.now() + 5 * 60_000 });
  jar.set(COOKIE, sign(Buffer.from(payload).toString("base64url")), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 300,
  });
}

export async function takeChallenge(kind: "reg" | "auth"): Promise<string | null> {
  const jar = await cookies();
  const raw = unsign(jar.get(COOKIE)?.value);
  jar.delete(COOKIE);
  if (!raw) return null;
  try {
    const data = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as { kind: string; challenge: string; exp: number };
    if (data.kind !== kind || data.exp < Date.now()) return null;
    return data.challenge;
  } catch {
    return null;
  }
}
