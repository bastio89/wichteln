import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { clientIp, createSession, getAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { passkeys } from "@/lib/db/schema";
import { rateLimit } from "@/lib/ratelimit";
import { rp, storeChallenge, takeChallenge } from "@/lib/webauthn";

type Body =
  | { step: "register-options" }
  | { step: "register-verify"; response: Parameters<typeof verifyRegistrationResponse>[0]["response"]; deviceName?: string }
  | { step: "login-options" }
  | { step: "login-verify"; response: Parameters<typeof verifyAuthenticationResponse>[0]["response"] };

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body) return fail("Ungültige Anfrage");
  const { origin, rpID, rpName } = await rp();

  if (body.step === "register-options" || body.step === "register-verify") {
    const account = await getAccount();
    if (!account) return fail("Bitte melde dich zuerst an.", 401);

    if (body.step === "register-options") {
      const existing = await db.select().from(passkeys).where(eq(passkeys.accountId, account.id));
      const options = await generateRegistrationOptions({
        rpName,
        rpID,
        userName: account.username,
        userDisplayName: account.displayName,
        userID: new TextEncoder().encode(account.id),
        attestationType: "none",
        excludeCredentials: existing.map((p) => ({ id: p.id, transports: p.transports })),
        authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
      });
      await storeChallenge("reg", options.challenge);
      return NextResponse.json(options);
    }

    const challenge = await takeChallenge("reg");
    if (!challenge) return fail("Die Anfrage ist abgelaufen. Bitte noch einmal versuchen.");
    try {
      const result = await verifyRegistrationResponse({
        response: body.response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: false,
      });
      if (!result.verified) return fail("Der Passkey konnte nicht bestätigt werden.");
      const cred = result.registrationInfo.credential;
      await db.insert(passkeys).values({
        id: cred.id,
        accountId: account.id,
        publicKey: isoBase64URL.fromBuffer(cred.publicKey),
        counter: cred.counter,
        transports: cred.transports ?? [],
        deviceName: (body.deviceName ?? "").slice(0, 60) || null,
      });
      return NextResponse.json({ ok: true });
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Fehler beim Passkey");
    }
  }

  if (body.step === "login-options") {
    const ip = await clientIp();
    if (!(await rateLimit(`passkey:${ip}`, 30, 900))) return fail("Zu viele Versuche.", 429);
    const options = await generateAuthenticationOptions({ rpID, userVerification: "preferred" });
    await storeChallenge("auth", options.challenge);
    return NextResponse.json(options);
  }

  if (body.step === "login-verify") {
    const challenge = await takeChallenge("auth");
    if (!challenge) return fail("Die Anfrage ist abgelaufen. Bitte noch einmal versuchen.");
    const [pk] = await db.select().from(passkeys).where(eq(passkeys.id, body.response.id)).limit(1);
    if (!pk) return fail("Diesen Passkey kennen wir nicht.");
    try {
      const result = await verifyAuthenticationResponse({
        response: body.response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: false,
        credential: {
          id: pk.id,
          publicKey: isoBase64URL.toBuffer(pk.publicKey),
          counter: pk.counter,
          transports: pk.transports as never,
        },
      });
      if (!result.verified) return fail("Anmeldung fehlgeschlagen.");
      await db
        .update(passkeys)
        .set({ counter: result.authenticationInfo.newCounter, lastUsedAt: new Date() })
        .where(eq(passkeys.id, pk.id));
      await createSession(pk.accountId);
      return NextResponse.json({ ok: true });
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Anmeldung fehlgeschlagen.");
    }
  }

  return fail("Unbekannter Schritt");
}
