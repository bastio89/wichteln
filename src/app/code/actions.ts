"use server";
import { redirect } from "next/navigation";
import { clientIp } from "@/lib/auth";
import { redeemDeviceCode } from "@/lib/device-code";
import { linkPath, normalizeCode } from "@/lib/device-code-format";
import { rateLimit } from "@/lib/ratelimit";
import type { FormState } from "@/components/ui/forms";

/** „Schon eingeladen?“ – Geräte-Code einlösen oder eingefügten Wichtel-Link öffnen. */
export async function resumeAction(_p: FormState, fd: FormData): Promise<FormState> {
  const input = String(fd.get("code") ?? "").slice(0, 500);
  if (!input.trim()) return { error: "Gib deinen Geräte-Code ein oder füge deinen Link ein." };
  const path = linkPath(input);
  if (path) redirect(path);
  if (!normalizeCode(input)) {
    return { error: "Das sieht weder nach einem Geräte-Code (z. B. K7M-4QX) noch nach einem Wichtel-Link aus." };
  }
  if (!(await rateLimit(`redeem:${await clientIp()}`, 10, 600))) {
    return { error: "Zu viele Versuche. Bitte warte ein paar Minuten." };
  }
  const token = await redeemDeviceCode(input);
  if (!token) {
    return { error: "Dieser Code stimmt nicht oder ist abgelaufen. Hol dir auf deinem anderen Gerät einfach einen neuen." };
  }
  redirect(`/m/${token}`);
}
