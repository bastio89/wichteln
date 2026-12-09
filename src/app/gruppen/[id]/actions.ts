"use server";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  adminInvites,
  assignments,
  avatarPhotos,
  bringItems,
  exclusions,
  groupAdmins,
  groups,
  members,
  roundMembers,
  rounds,
  type RevealStyle,
  type RoundModules,
} from "@/lib/db/schema";
import { DEFAULT_MODULES, REVEAL_STYLES, THEMES, VARIANTS, bringCategory } from "@/lib/constants";
import { berlinLocalToDate } from "@/lib/time";
import { createLiveSession } from "@/lib/live";
import { pushToMembers } from "@/lib/push";
import {
  currentRound,
  executeDraw,
  logEvent,
  memberToken,
  modulesOf,
  newMemberCredentials,
  roundParticipantIds,
  rulesOf,
} from "@/lib/wichtel";
import type { FormState } from "@/components/ui/forms";
import { createAdminInvite, organizerAccess } from "@/lib/orga";
import { appOrigin } from "@/lib/auth";

/** Besitzer oder Mit-Organisator – sonst 404. */
async function ownerCtx(groupId: string) {
  const account = await requireAccount(`/gruppen/${groupId}`);
  const access = await organizerAccess(groupId, account.id);
  if (!access) notFound();
  const round = await currentRound(groupId);
  if (!round) notFound();
  return { account, group: access.group, role: access.role, round };
}

/** Nur der Besitzer der Gruppe (Gruppe löschen, Organisator-Team verwalten). */
async function realOwnerCtx(groupId: string) {
  const ctx = await ownerCtx(groupId);
  if (ctx.role !== "owner") throw new Error("Nur der Besitzer der Gruppe darf das.");
  return ctx;
}

const done = (groupId: string, ok?: string): FormState => {
  revalidatePath(`/gruppen/${groupId}`);
  return ok ? { ok, t: Date.now() } : null;
};

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};

// ------------------------------------------------------------------ Gruppe
export async function updateGroupAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await ownerCtx(groupId);
  const name = str(fd, "name").slice(0, 60);
  if (name.length < 2) return { error: "Bitte gib einen Gruppennamen ein." };
  const theme = THEMES.some((t) => t.id === str(fd, "theme")) ? str(fd, "theme") : "weihnachten";
  await db
    .update(groups)
    .set({ name, theme, joinOpen: fd.get("joinOpen") === "on" })
    .where(eq(groups.id, groupId));
  return done(groupId, "Gespeichert.");
}

export async function deleteGroupAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { group } = await realOwnerCtx(groupId);
  if (str(fd, "confirm") !== group.name) return { error: `Bitte tippe zur Bestätigung genau „${group.name}“ ein.` };
  await db.delete(groups).where(eq(groups.id, groupId));
  redirect("/konto");
}

// ------------------------------------------------------------------ Teilnehmer
export async function addMemberAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { round } = await ownerCtx(groupId);
  const name = str(fd, "name").slice(0, 40);
  if (!name) return { error: "Wie heißt die Person?" };
  const creds = newMemberCredentials();
  const guardian = str(fd, "guardian") || null;
  const [m] = await db
    .insert(members)
    .values({
      groupId,
      name,
      avatar: str(fd, "avatar").slice(0, 16) || "🎅",
      household: str(fd, "household").slice(0, 40) || null,
      guardianMemberId: guardian,
      tokenHash: creds.tokenHash,
      tokenEnc: creds.tokenEnc,
    })
    .returning({ id: members.id });
  if (round.status === "planung") await db.insert(roundMembers).values({ roundId: round.id, memberId: m.id });
  return done(groupId, `${name} ist dabei! Teile jetzt den persönlichen Link.`);
}

export async function updateMemberAction(groupId: string, memberId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await ownerCtx(groupId);
  const name = str(fd, "name").slice(0, 40);
  if (!name) return { error: "Der Name darf nicht leer sein." };
  const guardian = str(fd, "guardian");
  await db
    .update(members)
    .set({
      name,
      avatar: str(fd, "avatar").slice(0, 16) || "🎅",
      household: str(fd, "household").slice(0, 40) || null,
      guardianMemberId: guardian && guardian !== memberId ? guardian : null,
    })
    .where(and(eq(members.id, memberId), eq(members.groupId, groupId)));
  return done(groupId, "Gespeichert.");
}

export async function removeMemberAction(groupId: string, memberId: string) {
  const { round } = await ownerCtx(groupId);
  if (round.status !== "planung") {
    const inRound = await db
      .select()
      .from(assignments)
      .where(and(eq(assignments.roundId, round.id), eq(assignments.giverId, memberId)))
      .limit(1);
    if (inRound.length) throw new Error("Nach der Auslosung kann niemand mehr entfernt werden.");
  }
  await db
    .update(members)
    .set({ removedAt: new Date() })
    .where(and(eq(members.id, memberId), eq(members.groupId, groupId)));
  await db.delete(roundMembers).where(and(eq(roundMembers.roundId, round.id), eq(roundMembers.memberId, memberId)));
  done(groupId);
}

export async function toggleParticipationAction(groupId: string, memberId: string) {
  const { round } = await ownerCtx(groupId);
  if (round.status !== "planung") return;
  const ids = await roundParticipantIds(round.id);
  if (ids.includes(memberId))
    await db.delete(roundMembers).where(and(eq(roundMembers.roundId, round.id), eq(roundMembers.memberId, memberId)));
  else await db.insert(roundMembers).values({ roundId: round.id, memberId });
  done(groupId);
}

export async function rotateLinkAction(groupId: string, memberId: string) {
  const { round } = await ownerCtx(groupId);
  const creds = newMemberCredentials();
  const [m] = await db
    .update(members)
    .set({ tokenHash: creds.tokenHash, tokenEnc: creds.tokenEnc, claimedAt: null })
    .where(and(eq(members.id, memberId), eq(members.groupId, groupId)))
    .returning({ name: members.name });
  if (m) await logEvent(groupId, round.id, "link", `🔗 Für ${m.name} wurde ein neuer persönlicher Link ausgestellt.`);
  done(groupId);
}

// ------------------------------------------------------------------ Regeln
export async function saveRulesAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { round } = await ownerCtx(groupId);
  if (round.status !== "planung") return { error: "Nach der Auslosung lassen sich die Regeln nicht mehr ändern." };
  const rules = {
    households: fd.get("households") === "on",
    noRepeatYears: Math.max(0, Math.min(10, Number(fd.get("noRepeatYears") ?? 0) || 0)),
    noMutual: fd.get("noMutual") === "on",
    bigCircle: fd.get("bigCircle") === "on",
    giftsPerPerson: fd.get("giftsPerPerson") === "2" ? 2 : 1,
  };
  await db.update(rounds).set({ rules }).where(eq(rounds.id, round.id));
  return done(groupId, "Regeln gespeichert.");
}

export async function addExclusionAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await ownerCtx(groupId);
  const giver = str(fd, "giver");
  const receiver = str(fd, "receiver");
  if (!giver || !receiver || giver === receiver) return { error: "Bitte zwei verschiedene Personen auswählen." };
  const valid = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.groupId, groupId), inArray(members.id, [giver, receiver])));
  if (valid.length !== 2) return { error: "Unbekannte Person." };
  const rows = [{ groupId, giverId: giver, receiverId: receiver }];
  if (fd.get("both") === "on") rows.push({ groupId, giverId: receiver, receiverId: giver });
  await db.insert(exclusions).values(rows).onConflictDoNothing();
  return done(groupId, "Ausschluss gespeichert.");
}

export async function removeExclusionAction(groupId: string, giver: string, receiver: string) {
  await ownerCtx(groupId);
  await db
    .delete(exclusions)
    .where(and(eq(exclusions.groupId, groupId), eq(exclusions.giverId, giver), eq(exclusions.receiverId, receiver)));
  done(groupId);
}

export async function importHistoryAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { round } = await ownerCtx(groupId);
  const year = Number(fd.get("year"));
  if (!Number.isInteger(year) || year >= round.year || year < 1990)
    return { error: "Bitte ein Jahr vor der aktuellen Runde wählen." };
  const groupMemberIds = new Set(
    (await db.select({ id: members.id }).from(members).where(eq(members.groupId, groupId))).map((m) => m.id),
  );
  const pairs: { giverId: string; receiverId: string }[] = [];
  for (const [key, value] of fd.entries()) {
    if (!key.startsWith("pair:") || typeof value !== "string" || !value) continue;
    const giverId = key.slice(5);
    if (groupMemberIds.has(giverId) && groupMemberIds.has(value) && giverId !== value) pairs.push({ giverId, receiverId: value });
  }
  if (!pairs.length) return { error: "Bitte mindestens eine Zuordnung eintragen." };
  await db.transaction(async (tx) => {
    const [r] = await tx
      .insert(rounds)
      .values({ groupId, year, imported: true, status: "archiviert", title: `Wichteln ${year}` })
      .returning({ id: rounds.id });
    await tx.insert(assignments).values(pairs.map((p) => ({ ...p, roundId: r.id, revealedAt: new Date() })));
    const memberIds = [...new Set(pairs.flatMap((p) => [p.giverId, p.receiverId]))];
    await tx.insert(roundMembers).values(memberIds.map((memberId) => ({ roundId: r.id, memberId })));
  });
  return done(groupId, `Wichteln ${year} nachgetragen – diese Paare werden bei der Auslosung berücksichtigt.`);
}

export async function deleteHistoryAction(groupId: string, roundId: string) {
  await ownerCtx(groupId);
  await db.delete(rounds).where(and(eq(rounds.id, roundId), eq(rounds.groupId, groupId), eq(rounds.imported, true)));
  done(groupId);
}

// ------------------------------------------------------------------ Einstellungen
export async function saveSettingsAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { round } = await ownerCtx(groupId);
  const num = (k: string) => {
    const v = str(fd, k);
    if (!v) return null;
    const n = Math.round(Number(v.replace(",", ".")));
    return Number.isFinite(n) && n >= 0 && n < 100000 ? n : null;
  };
  const variant = VARIANTS.some((v) => v.id === str(fd, "variant")) ? str(fd, "variant") : "klassisch";
  const revealStyle = (
    REVEAL_STYLES.some((s) => s.id === str(fd, "revealStyle")) ? str(fd, "revealStyle") : "geschenk"
  ) as RevealStyle;
  const modules = Object.fromEntries(
    (Object.keys(DEFAULT_MODULES) as (keyof RoundModules)[]).map((k) => [k, fd.get(`mod:${k}`) === "on"]),
  ) as RoundModules;
  const patch: Partial<typeof rounds.$inferInsert> = {
    title: str(fd, "title").slice(0, 80) || null,
    budgetMin: num("budgetMin"),
    budgetMax: num("budgetMax"),
    eventAt: berlinLocalToDate(str(fd, "eventAt")),
    eventPlace: str(fd, "eventPlace").slice(0, 120) || null,
    variant,
    variantNote: str(fd, "variantNote").slice(0, 200) || null,
    revealStyle,
    revealAt: berlinLocalToDate(str(fd, "revealAt")),
    modules,
  };
  if (round.status === "planung") patch.revealMode = str(fd, "revealMode") === "live" ? "live" : "link";
  await db.update(rounds).set(patch).where(eq(rounds.id, round.id));
  return done(groupId, "Einstellungen gespeichert.");
}

// ------------------------------------------------------------------ Auslosung
export async function drawAction(groupId: string, _p: FormState): Promise<FormState> {
  const { group, round } = await ownerCtx(groupId);
  if (round.status !== "planung") return { error: "Diese Runde ist schon ausgelost." };
  try {
    await executeDraw(round);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Die Auslosung hat nicht geklappt." };
  }
  await logEvent(groupId, round.id, "draw", "🎲 Die Lose wurden gezogen!");
  const ids = await roundParticipantIds(round.id);
  await pushToMembers(ids, {
    title: `🎁 ${group.name}: Die Lose sind gezogen!`,
    body: round.revealAt
      ? "Dein Los öffnet sich bald – schau rein!"
      : "Öffne jetzt dein Los und finde heraus, wen du beschenkst.",
    tag: `draw-${round.id}`,
  });
  return done(groupId, "Ausgelost! 🎉");
}

export async function redrawAction(groupId: string, _p: FormState): Promise<FormState> {
  const { round } = await ownerCtx(groupId);
  if (round.status !== "gezogen") return { error: "Neu auslosen geht nur direkt nach der Auslosung." };
  const opened = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(and(eq(assignments.roundId, round.id), isNotNull(assignments.revealedAt)))
    .limit(1);
  if (opened.length) return { error: "Mindestens ein Los wurde schon geöffnet – neu auslosen ist nicht mehr fair." };
  await db.transaction(async (tx) => {
    await tx.delete(assignments).where(eq(assignments.roundId, round.id));
    await tx.update(rounds).set({ status: "planung", drawnAt: null }).where(eq(rounds.id, round.id));
  });
  await logEvent(groupId, round.id, "reset", "↩️ Die Auslosung wurde zurückgesetzt (noch kein Los war geöffnet).");
  return done(groupId, "Zurückgesetzt. Du kannst jetzt Teilnehmer und Regeln ändern und neu auslosen.");
}

export async function breakSealAction(groupId: string, memberId: string, _p: FormState): Promise<FormState> {
  const { round } = await ownerCtx(groupId);
  const rows = await db
    .select({ receiver: members.name })
    .from(assignments)
    .innerJoin(members, eq(members.id, assignments.receiverId))
    .where(and(eq(assignments.roundId, round.id), eq(assignments.giverId, memberId)));
  const [giver] = await db.select({ name: members.name }).from(members).where(eq(members.id, memberId));
  if (!rows.length || !giver) return { error: "Für diese Person gibt es keinen Umschlag." };
  await logEvent(groupId, round.id, "seal", `🔓 Der Organisator hat den versiegelten Umschlag von ${giver.name} geöffnet.`);
  revalidatePath(`/gruppen/${groupId}`);
  return { ok: `${giver.name} beschenkt: ${rows.map((r) => r.receiver).join(" & ")}`, t: Date.now() };
}

export async function startLiveAction(groupId: string, kind: "auslosung" | "aufloesung") {
  const { round } = await ownerCtx(groupId);
  if (kind === "auslosung") {
    if (round.status === "planung") {
      await executeDraw(round);
      await db.update(rounds).set({ revealMode: "live" }).where(eq(rounds.id, round.id));
      await logEvent(groupId, round.id, "draw", "🎬 Die Lose wurden für die Live-Show gezogen!");
    }
  } else if (round.status !== "gezogen") {
    throw new Error("Die Auflösung geht erst nach der Auslosung.");
  }
  const fresh = (await currentRound(groupId))!;
  const token = await createLiveSession(fresh, kind);
  redirect(`/show/${token}`);
}

export async function resolveAction(groupId: string) {
  const { round } = await ownerCtx(groupId);
  if (round.status !== "gezogen") return;
  await db.update(rounds).set({ status: "aufgeloest", resolvedAt: new Date() }).where(eq(rounds.id, round.id));
  await logEvent(groupId, round.id, "resolve", "🎉 Das Geheimnis ist gelüftet – alle sehen jetzt, wer wen beschenkt hat.");
  const ids = await roundParticipantIds(round.id);
  await pushToMembers(ids, { title: "🎉 Die Auflösung ist da!", body: "Schau nach, wer dein Wichtel war." });
  done(groupId);
}

export async function newRoundAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { round } = await ownerCtx(groupId);
  if (round.status === "planung" || round.status === "gezogen")
    return { error: "Erst die aktuelle Runde auflösen, dann eine neue starten." };
  const year = Number(fd.get("year")) || round.year + 1;
  if (year <= round.year) return { error: `Die neue Runde muss nach ${round.year} liegen.` };
  const active = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.groupId, groupId), isNull(members.removedAt)));
  await db.transaction(async (tx) => {
    await tx.update(rounds).set({ status: "archiviert" }).where(eq(rounds.id, round.id));
    const [r] = await tx
      .insert(rounds)
      .values({
        groupId,
        year,
        budgetMin: round.budgetMin,
        budgetMax: round.budgetMax,
        variant: round.variant,
        variantNote: round.variantNote,
        revealMode: round.revealMode,
        revealStyle: round.revealStyle,
        rules: rulesOf(round),
        modules: modulesOf(round),
        eventPlace: round.eventPlace,
      })
      .returning({ id: rounds.id });
    if (active.length) await tx.insert(roundMembers).values(active.map((m) => ({ roundId: r.id, memberId: m.id })));
  });
  await logEvent(groupId, null, "round", `✨ Die Wichtelrunde ${year} ist eröffnet!`);
  return done(groupId, `Runde ${year} gestartet!`);
}

/** Link eines Mitglieds für den Organisator (z. B. zum erneuten Teilen) */
export async function memberLinkFor(groupId: string, memberId: string): Promise<string | null> {
  await ownerCtx(groupId);
  const [m] = await db
    .select()
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.groupId, groupId)));
  if (!m) return null;
  return `${await appOrigin()}/m/${memberToken(m)}`;
}

// ------------------------------------------------------------------ Organisator-Team
export type InviteState = { error?: string; link?: string; t?: number } | null;

export async function createAdminInviteAction(groupId: string): Promise<InviteState> {
  await realOwnerCtx(groupId);
  const token = await createAdminInvite(groupId);
  return { link: `${await appOrigin()}/orga/${token}`, t: Date.now() };
}

export async function removeAdminAction(groupId: string, accountId: string) {
  await realOwnerCtx(groupId);
  await db.delete(groupAdmins).where(and(eq(groupAdmins.groupId, groupId), eq(groupAdmins.accountId, accountId)));
  revalidatePath(`/gruppen/${groupId}`);
}

/** Offene Einladungslinks ungültig machen. */
export async function revokeAdminInvitesAction(groupId: string) {
  await realOwnerCtx(groupId);
  await db
    .update(adminInvites)
    .set({ expiresAt: new Date() })
    .where(and(eq(adminInvites.groupId, groupId), isNull(adminInvites.usedAt)));
  revalidatePath(`/gruppen/${groupId}`);
}

export async function leaveOrgaAction(groupId: string) {
  const { account, role } = await ownerCtx(groupId);
  if (role === "owner") return;
  await db.delete(groupAdmins).where(and(eq(groupAdmins.groupId, groupId), eq(groupAdmins.accountId, account.id)));
  redirect("/konto");
}

// ------------------------------------------------------------------ Wer bringt was mit?
export async function addBringItemAdminAction(groupId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { round } = await ownerCtx(groupId);
  const title = str(fd, "title").slice(0, 80);
  if (!title) return { error: "Was wird gebraucht?" };
  const count = await db.$count(bringItems, eq(bringItems.roundId, round.id));
  if (count >= 150) return { error: "Die Liste ist schon sehr lang 😉" };
  let memberId: string | null = str(fd, "member") || null;
  if (memberId) {
    const [m] = await db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.id, memberId), eq(members.groupId, groupId), isNull(members.removedAt)));
    memberId = m?.id ?? null;
  }
  await db
    .insert(bringItems)
    .values({ roundId: round.id, title, category: bringCategory(fd.get("category")), memberId, createdBy: null });
  return done(groupId, "Eingetragen.");
}

export async function deleteBringItemAdminAction(groupId: string, itemId: string) {
  const { round } = await ownerCtx(groupId);
  await db.delete(bringItems).where(and(eq(bringItems.id, itemId), eq(bringItems.roundId, round.id)));
  done(groupId);
}

// ------------------------------------------------------------------ Profilbilder
/** Organisatoren können unpassende Profilbilder entfernen – dann gilt wieder das Emoji. */
export async function removeMemberPhotoAction(groupId: string, memberId: string) {
  await ownerCtx(groupId);
  const [m] = await db
    .update(members)
    .set({ photoId: null })
    .where(and(eq(members.id, memberId), eq(members.groupId, groupId)))
    .returning({ id: members.id });
  if (m) await db.delete(avatarPhotos).where(eq(avatarPhotos.memberId, m.id));
  done(groupId);
}
