"use server";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clientIp, getAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  assignments,
  avatarPhotos,
  bringItems,
  guesses,
  liveSessions,
  members,
  messages,
  photos,
  pushSubscriptions,
  roundMembers,
  thanksPosts,
  thanksReactions,
  wishes,
  type GiftStatus,
  type MemberProfile,
} from "@/lib/db/schema";
import { REACTIONS, bringCategory } from "@/lib/constants";
import { activeLive } from "@/lib/live";
import { sniffImage } from "@/lib/image-sniff";
import { linkPreview } from "@/lib/preview";
import { createDeviceCode } from "@/lib/device-code";
import { pushToMembers } from "@/lib/push";
import { rateLimit } from "@/lib/ratelimit";
import {
  currentRound,
  logEvent,
  memberByToken,
  modulesOf,
  newMemberCredentials,
  revealOpen,
  roundParticipantIds,
} from "@/lib/wichtel";
import type { FormState } from "@/components/ui/forms";

async function ctx(token: string) {
  const found = await memberByToken(token);
  if (!found) throw new Error("Dieser Link ist ungültig.");
  const round = await currentRound(found.group.id);
  if (!round) throw new Error("Keine aktive Runde.");
  return { ...found, round, modules: modulesOf(round) };
}

const refresh = (token: string, ok?: string): FormState => {
  revalidatePath(`/m/${token}`);
  return ok ? { ok, t: Date.now() } : null;
};

const text = (fd: FormData, k: string, max: number) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
};

// ------------------------------------------------------------------ Los öffnen
export type RevealResult = { receivers: { name: string; avatar: string; photoId: string | null }[] } | { error: string };

export async function revealAction(token: string): Promise<RevealResult> {
  const { member, round } = await ctx(token);
  if (!revealOpen(round)) return { error: "Dein Los ist noch nicht freigegeben." };
  if (round.revealMode === "live") {
    const live = await activeLive(round.id, "auslosung");
    if (live) return { error: "Die Lose werden gerade live gezogen – mach bei der Show mit!" };
  }
  const rows = await db
    .select({
      id: assignments.id,
      revealedAt: assignments.revealedAt,
      name: members.name,
      avatar: members.avatar,
      photoId: members.photoId,
    })
    .from(assignments)
    .innerJoin(members, eq(members.id, assignments.receiverId))
    .where(and(eq(assignments.roundId, round.id), eq(assignments.giverId, member.id)));
  if (!rows.length) return { error: "Für dich gibt es in dieser Runde kein Los." };
  await db
    .update(assignments)
    .set({ revealedAt: new Date() })
    .where(and(eq(assignments.roundId, round.id), eq(assignments.giverId, member.id), isNull(assignments.revealedAt)));
  return { receivers: rows.map((r) => ({ name: r.name, avatar: r.avatar, photoId: r.photoId })) };
}

// ------------------------------------------------------------------ Wunschliste & Profil
export async function saveWishAction(token: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member, modules } = await ctx(token);
  if (!modules.wishlist) return { error: "Wunschlisten sind in dieser Gruppe ausgeschaltet." };
  const title = text(fd, "title", 140);
  if (!title) return { error: "Was wünschst du dir?" };
  let url = text(fd, "url", 600) || null;
  if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
  if (url) {
    try {
      new URL(url);
    } catch {
      return { error: "Der Link sieht nicht richtig aus." };
    }
  }
  const priceRaw = text(fd, "price", 10).replace(",", ".");
  const typed = priceRaw ? Math.round(Number(priceRaw)) : null;
  const count = await db
    .select({ n: sql<number>`count(*)` })
    .from(wishes)
    .where(eq(wishes.memberId, member.id));
  if (Number(count[0]?.n ?? 0) >= 40) return { error: "Das sind schon ganz schön viele Wünsche 😉" };
  // Vorschau (Bild, Titel, Preis) vom Shop holen – begrenzt, damit niemand die App als Abruf-Dienst missbraucht.
  const preview = url && (await rateLimit(`preview:${member.id}`, 30, 3600)) ? await linkPreview(url) : null;
  const price = typed !== null && Number.isFinite(typed) && typed >= 0 ? typed : (preview?.euro ?? null);
  await db.insert(wishes).values({
    memberId: member.id,
    title,
    url,
    price,
    previewTitle: preview?.title ?? null,
    previewImage: preview?.image ?? null,
    previewPrice: preview?.price ?? null,
    previewSite: preview?.site ?? null,
    priority: Math.min(3, Math.max(1, Number(fd.get("priority")) || 2)),
    note: text(fd, "note", 300) || null,
  });
  return refresh(token, "Wunsch gespeichert 🎁");
}

export async function deleteWishAction(token: string, wishId: string) {
  const { member } = await ctx(token);
  await db.delete(wishes).where(and(eq(wishes.id, wishId), eq(wishes.memberId, member.id)));
  refresh(token);
}

export async function saveProfileAction(token: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member } = await ctx(token);
  const profile: MemberProfile = {
    hobbies: text(fd, "hobbies", 300),
    loves: text(fd, "loves", 300),
    colors: text(fd, "colors", 200),
    sizes: text(fd, "sizes", 200),
    nogos: text(fd, "nogos", 300),
    allergies: text(fd, "allergies", 200),
    surpriseMe: fd.get("surpriseMe") === "on",
  };
  const avatar = text(fd, "avatar", 16);
  await db
    .update(members)
    .set({ profile, ...(avatar ? { avatar } : {}) })
    .where(eq(members.id, member.id));
  return refresh(token, "Gespeichert ✨");
}

// ------------------------------------------------------------------ Anonyme Post
async function myGivingAssignment(memberId: string, roundId: string, assignmentId: string) {
  const [a] = await db
    .select()
    .from(assignments)
    .where(and(eq(assignments.id, assignmentId), eq(assignments.roundId, roundId), eq(assignments.giverId, memberId)));
  return a ?? null;
}

export async function askAction(token: string, assignmentId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member, round, modules, group } = await ctx(token);
  if (!modules.questions) return { error: "Anonyme Fragen sind ausgeschaltet." };
  const a = await myGivingAssignment(member.id, round.id, assignmentId);
  if (!a || !a.revealedAt) return { error: "Öffne zuerst dein Los." };
  const body = text(fd, "body", 500);
  if (!body) return { error: "Was möchtest du wissen?" };
  if (!(await rateLimit(`ask:${member.id}`, 30, 3600))) return { error: "Langsam, Detektiv! Versuch es später nochmal." };
  await db.insert(messages).values({ assignmentId, kind: "frage", body });
  await pushToMembers([a.receiverId], {
    title: `💬 ${group.name}: Dein Wichtel hat eine Frage`,
    body: body.length > 80 ? `${body.slice(0, 77)}…` : body,
    path: "#post",
  });
  return refresh(token, "Frage ist anonym unterwegs 🕊️");
}

export async function hintAction(token: string, assignmentId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member, round, modules, group } = await ctx(token);
  if (!modules.hints) return { error: "Hinweise sind ausgeschaltet." };
  const a = await myGivingAssignment(member.id, round.id, assignmentId);
  if (!a || !a.revealedAt) return { error: "Öffne zuerst dein Los." };
  const body = text(fd, "body", 300);
  if (!body) return { error: "Welchen Hinweis möchtest du geben?" };
  if (!(await rateLimit(`hint:${member.id}`, 20, 3600))) return { error: "Genug Hinweise für den Moment 😉" };
  await db.insert(messages).values({ assignmentId, kind: "hinweis", body });
  await pushToMembers([a.receiverId], {
    title: `🔍 ${group.name}: Ein neuer Hinweis!`,
    body: "Dein Wichtel hat dir einen Rätsel-Tipp geschickt.",
    path: "#post",
  });
  return refresh(token, "Hinweis verschickt 🔍");
}

export async function answerAction(token: string, questionId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member, round, group } = await ctx(token);
  const [q] = await db
    .select({ id: messages.id, assignmentId: messages.assignmentId, giverId: assignments.giverId })
    .from(messages)
    .innerJoin(assignments, eq(assignments.id, messages.assignmentId))
    .where(
      and(
        eq(messages.id, questionId),
        eq(messages.kind, "frage"),
        eq(assignments.receiverId, member.id),
        eq(assignments.roundId, round.id),
      ),
    );
  if (!q) return { error: "Diese Frage gibt es nicht." };
  const body = text(fd, "body", 500);
  if (!body) return { error: "Bitte gib eine Antwort ein." };
  await db.delete(messages).where(and(eq(messages.parentId, q.id), eq(messages.kind, "antwort")));
  await db.insert(messages).values({ assignmentId: q.assignmentId, kind: "antwort", parentId: q.id, body });
  await db.update(messages).set({ readAt: new Date() }).where(eq(messages.id, q.id));
  await pushToMembers([q.giverId], {
    title: `💬 ${group.name}: Du hast eine Antwort!`,
    body: body.length > 80 ? `${body.slice(0, 77)}…` : body,
    path: "#wichtel",
  });
  return refresh(token, "Antwort gesendet ✉️");
}

export async function markPostReadAction(token: string) {
  const { member, round } = await ctx(token);
  const mine = db
    .select({ id: assignments.id })
    .from(assignments)
    .where(and(eq(assignments.roundId, round.id), eq(assignments.receiverId, member.id)));
  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(and(inArray(messages.assignmentId, mine), eq(messages.kind, "hinweis"), isNull(messages.readAt)));
}

// ------------------------------------------------------------------ Geschenk-Status
export async function giftStatusAction(token: string, assignmentId: string, status: GiftStatus) {
  const { member, round, modules } = await ctx(token);
  if (!modules.giftStatus || !["offen", "besorgt", "verpackt"].includes(status)) return;
  await db
    .update(assignments)
    .set({ giftStatus: status })
    .where(and(eq(assignments.id, assignmentId), eq(assignments.giverId, member.id), eq(assignments.roundId, round.id)));
  refresh(token);
}

// ------------------------------------------------------------------ Rate-Spiel
export async function guessAction(token: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member, round, modules } = await ctx(token);
  if (!modules.guessing) return { error: "Das Rate-Spiel ist ausgeschaltet." };
  if (round.status !== "gezogen") return { error: "Tippen geht nur, solange noch nicht aufgelöst ist." };
  const participants = new Set(await roundParticipantIds(round.id));
  const picks = fd
    .getAll("guess")
    .map(String)
    .filter((id) => id && id !== member.id && participants.has(id));
  const unique = [...new Set(picks)];
  if (!unique.length) return { error: "Wähle aus, wen du verdächtigst!" };
  await db.transaction(async (tx) => {
    await tx.delete(guesses).where(and(eq(guesses.roundId, round.id), eq(guesses.guesserId, member.id)));
    await tx.insert(guesses).values(unique.map((guessedId) => ({ roundId: round.id, guesserId: member.id, guessedId })));
  });
  return refresh(token, "Tipp gespeichert 🕵️ – du kannst ihn bis zur Auflösung ändern.");
}

// ------------------------------------------------------------------ Danke-Wand
export async function thanksAction(token: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member, round, modules } = await ctx(token);
  if (!modules.thanksWall) return { error: "Die Danke-Wand ist ausgeschaltet." };
  const body = text(fd, "body", 600);
  const file = fd.get("photo");
  const hasPhoto = file instanceof File && file.size > 0;
  if (!body && !hasPhoto) return { error: "Schreib etwas oder wähle ein Foto aus." };
  if (!(await rateLimit(`thanks:${member.id}`, 20, 3600))) return { error: "Das waren viele Posts – kurze Pause!" };
  let photoId: string | null = null;
  if (hasPhoto) {
    const f = file as File;
    if (f.size > 3_500_000) return { error: "Das Foto ist zu groß." };
    if (!["image/jpeg", "image/webp", "image/png"].includes(f.type)) return { error: "Bitte ein JPG-, PNG- oder WebP-Foto." };
    const data = Buffer.from(await f.arrayBuffer());
    const [p] = await db
      .insert(photos)
      .values({
        roundId: round.id,
        memberId: member.id,
        mime: f.type,
        data,
        width: Number(fd.get("w")) || null,
        height: Number(fd.get("h")) || null,
      })
      .returning({ id: photos.id });
    photoId = p.id;
  }
  await db.insert(thanksPosts).values({ roundId: round.id, memberId: member.id, body: body || null, photoId });
  return refresh(token, "Danke! 💛");
}

export async function deleteThanksAction(token: string, postId: string) {
  const { member } = await ctx(token);
  const [post] = await db
    .delete(thanksPosts)
    .where(and(eq(thanksPosts.id, postId), eq(thanksPosts.memberId, member.id)))
    .returning({ photoId: thanksPosts.photoId });
  if (post?.photoId) await db.delete(photos).where(eq(photos.id, post.photoId));
  refresh(token);
}

export async function reactAction(token: string, postId: string, emoji: string) {
  const { member, round } = await ctx(token);
  if (!REACTIONS.includes(emoji)) return;
  const [post] = await db
    .select({ id: thanksPosts.id })
    .from(thanksPosts)
    .where(and(eq(thanksPosts.id, postId), eq(thanksPosts.roundId, round.id)));
  if (!post) return;
  const existing = await db
    .select()
    .from(thanksReactions)
    .where(and(eq(thanksReactions.postId, postId), eq(thanksReactions.memberId, member.id), eq(thanksReactions.emoji, emoji)));
  if (existing.length)
    await db
      .delete(thanksReactions)
      .where(and(eq(thanksReactions.postId, postId), eq(thanksReactions.memberId, member.id), eq(thanksReactions.emoji, emoji)));
  else await db.insert(thanksReactions).values({ postId, memberId: member.id, emoji });
  refresh(token);
}

// ------------------------------------------------------------------ Konto, Betreute, Push
export async function linkAccountAction(token: string) {
  const { member } = await ctx(token);
  const account = await getAccount();
  if (!account) redirect(`/konto/anmelden?weiter=${encodeURIComponent(`/m/${token}`)}`);
  await db.update(members).set({ accountId: account.id }).where(eq(members.id, member.id));
  refresh(token);
}

export async function addWardAction(token: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member, round, group } = await ctx(token);
  if (round.status !== "planung") return { error: "Nach der Auslosung kann niemand mehr dazukommen." };
  const name = text(fd, "name", 40);
  if (!name) return { error: "Wie heißt die Person?" };
  const ip = await clientIp();
  if (!(await rateLimit(`ward:${ip}`, 20, 3600))) return { error: "Zu viele Versuche." };
  const creds = newMemberCredentials();
  const [m] = await db
    .insert(members)
    .values({
      groupId: group.id,
      name,
      avatar: text(fd, "avatar", 16) || "🧸",
      household: member.household,
      guardianMemberId: member.id,
      tokenHash: creds.tokenHash,
      tokenEnc: creds.tokenEnc,
      claimedAt: new Date(),
    })
    .returning({ id: members.id });
  await db.insert(roundMembers).values({ roundId: round.id, memberId: m.id });
  await logEvent(group.id, round.id, "join", `🧸 ${member.name} hat ${name} angemeldet.`);
  return refresh(token, `${name} ist dabei – du findest die Seite unten.`);
}

export async function savePushAction(token: string, sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const { member } = await ctx(token);
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return { error: "Ungültig" };
  await db
    .insert(pushSubscriptions)
    .values({ memberId: member.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { memberId: member.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    });
  return { ok: true };
}

export async function testPushAction(token: string) {
  const { member, group } = await ctx(token);
  await pushToMembers([member.id], { title: `🔔 ${group.name}`, body: "Super – Benachrichtigungen funktionieren!" });
}

/** Für die Live-Show: aktive Show-Art (oder null). */
export async function liveInfo(token: string) {
  const { round } = await ctx(token);
  const [live] = await db
    .select({ kind: liveSessions.kind })
    .from(liveSessions)
    .where(and(eq(liveSessions.roundId, round.id), isNull(liveSessions.endedAt)))
    .limit(1);
  return live?.kind ?? null;
}

// ------------------------------------------------------------------ Wer bringt was mit?
async function bringCtx(token: string) {
  const c = await ctx(token);
  if (!c.modules.bring) throw new Error("Die Mitbring-Liste ist in dieser Gruppe ausgeschaltet.");
  return c;
}

export async function addBringAction(token: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { member, round, modules } = await ctx(token);
  if (!modules.bring) return { error: "Die Mitbring-Liste ist in dieser Gruppe ausgeschaltet." };
  const title = text(fd, "title", 80);
  if (!title) return { error: "Was bringst du mit?" };
  const mine = await db
    .select({ n: sql<number>`count(*)` })
    .from(bringItems)
    .where(and(eq(bringItems.roundId, round.id), eq(bringItems.createdBy, member.id)));
  if (Number(mine[0]?.n ?? 0) >= 20) return { error: "Das reicht für ein ganzes Buffet 😄" };
  const wanted = fd.get("who") === "gesucht";
  await db.insert(bringItems).values({
    roundId: round.id,
    title,
    category: bringCategory(fd.get("category")),
    memberId: wanted ? null : member.id,
    createdBy: member.id,
  });
  return refresh(token, wanted ? "Eingetragen – mal sehen, wer's mitbringt!" : "Super, danke! 🙌");
}

/** „Bring ich mit!“ – nur für Dinge, die noch niemand übernommen hat. */
export async function claimBringAction(token: string, itemId: string) {
  const { member, round } = await bringCtx(token);
  await db
    .update(bringItems)
    .set({ memberId: member.id })
    .where(and(eq(bringItems.id, itemId), eq(bringItems.roundId, round.id), isNull(bringItems.memberId)));
  refresh(token);
}

/** „Doch nicht“ – zurück auf die Gesucht-Liste. */
export async function unclaimBringAction(token: string, itemId: string) {
  const { member, round } = await bringCtx(token);
  await db
    .update(bringItems)
    .set({ memberId: null })
    .where(and(eq(bringItems.id, itemId), eq(bringItems.roundId, round.id), eq(bringItems.memberId, member.id)));
  refresh(token);
}

/** Eigene Einträge löschen. */
export async function deleteBringAction(token: string, itemId: string) {
  const { member, round } = await bringCtx(token);
  await db
    .delete(bringItems)
    .where(and(eq(bringItems.id, itemId), eq(bringItems.roundId, round.id), eq(bringItems.createdBy, member.id)));
  refresh(token);
}

// ------------------------------------------------------------------ Profilbild
export type AvatarResult = { ok: true } | { error: string };

/** Speichert das (im Browser gerahmte) Profilbild. Erwartet ein PNG/WebP/JPEG bis 800 KB. */
export async function saveAvatarPhotoAction(token: string, fd: FormData): Promise<AvatarResult> {
  const { member, group, round } = await ctx(token);
  if (!(await rateLimit(`avatar:${member.id}`, 20, 3600)))
    return { error: "Genug Fotos für den Moment 📸 Probier es später nochmal." };
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Kein Bild erhalten." };
  if (file.size > 800_000) return { error: "Das Bild ist zu groß." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return { error: "Das ist kein unterstütztes Bild." };
  // Optional: das Gesicht ohne Rahmen (für den Wichtel-Tanz)
  let face: { faceMime: string; faceData: Buffer } | null = null;
  const faceFile = fd.get("face");
  if (faceFile instanceof File && faceFile.size > 0 && faceFile.size <= 500_000) {
    const fb = new Uint8Array(await faceFile.arrayBuffer());
    const fm = sniffImage(fb);
    if (fm) face = { faceMime: fm, faceData: Buffer.from(fb) };
  }
  const [photo] = await db
    .insert(avatarPhotos)
    .values({ memberId: member.id, mime, data: Buffer.from(bytes), ...face })
    .returning({ id: avatarPhotos.id });
  await db.update(members).set({ photoId: photo.id }).where(eq(members.id, member.id));
  if (member.photoId) {
    await db.delete(avatarPhotos).where(and(eq(avatarPhotos.id, member.photoId), eq(avatarPhotos.memberId, member.id)));
  } else {
    await logEvent(group.id, round.id, "foto", `📸 ${member.name} hat jetzt ein Wichtel-Bild.`);
  }
  revalidatePath(`/m/${token}`);
  return { ok: true };
}

export async function removeAvatarPhotoAction(token: string): Promise<AvatarResult> {
  const { member } = await ctx(token);
  await db.update(members).set({ photoId: null }).where(eq(members.id, member.id));
  await db.delete(avatarPhotos).where(eq(avatarPhotos.memberId, member.id));
  revalidatePath(`/m/${token}`);
  return { ok: true };
}

// ================================================================== Auf anderem Gerät öffnen
export type DeviceCodeResult = { code: string; expiresAt: string } | { error: string };

/** Kurzlebiger Geräte-Code, um die eigene Seite auf einem weiteren Gerät zu öffnen (z. B. in der Handy-App). */
export async function createDeviceCodeAction(token: string): Promise<DeviceCodeResult> {
  const found = await memberByToken(token);
  if (!found) return { error: "Dieser Link funktioniert nicht." };
  if (!(await rateLimit(`devicecode:${found.member.id}`, 10, 3600))) {
    return { error: "Zu viele Codes in kurzer Zeit. Bitte versuch es später nochmal." };
  }
  const { code, expiresAt } = await createDeviceCode(found.member.id);
  return { code, expiresAt: expiresAt.toISOString() };
}
