import { bigint, boolean, customType, integer, jsonb, pgSchema, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const w = pgSchema("wichteln");

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const accounts = w.table("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const accountSessions = w.table("account_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: uuid("account_id").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
});

export const passkeys = w.table("passkeys", {
  id: text("id").primaryKey(),
  accountId: uuid("account_id").notNull(),
  publicKey: text("public_key").notNull(),
  counter: bigint("counter", { mode: "number" }).notNull().default(0),
  transports: text("transports").array().notNull().default([]),
  deviceName: text("device_name"),
  createdAt: ts("created_at").notNull().defaultNow(),
  lastUsedAt: ts("last_used_at"),
});

export const recoveryCodes = w.table("recovery_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id").notNull(),
  codeHash: text("code_hash").notNull(),
  usedAt: ts("used_at"),
});

export const groups = w.table("groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  ownerAccountId: uuid("owner_account_id").notNull(),
  joinCode: text("join_code").notNull(),
  joinOpen: boolean("join_open").notNull().default(true),
  theme: text("theme").notNull().default("weihnachten"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export type MemberProfile = {
  hobbies?: string;
  colors?: string;
  sizes?: string;
  nogos?: string;
  allergies?: string;
  loves?: string;
  surpriseMe?: boolean;
};

export const members = w.table("members", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").notNull(),
  name: text("name").notNull(),
  avatar: text("avatar").notNull().default("🎅"),
  household: text("household"),
  guardianMemberId: uuid("guardian_member_id"),
  accountId: uuid("account_id"),
  tokenHash: text("token_hash").notNull(),
  tokenEnc: text("token_enc").notNull(),
  claimedAt: ts("claimed_at"),
  lastSeenAt: ts("last_seen_at"),
  profile: jsonb("profile").$type<MemberProfile>().notNull().default({}),
  /** Eigenes Profilbild (mit Rahmen); sonst wird das Emoji gezeigt. */
  photoId: uuid("photo_id"),
  createdAt: ts("created_at").notNull().defaultNow(),
  removedAt: ts("removed_at"),
});

/** Kurzlebige Geräte-Codes (nur HMAC gespeichert), um die eigene Seite auf einem weiteren Gerät zu öffnen. */
export const deviceCodes = w.table("device_codes", {
  codeHash: text("code_hash").primaryKey(),
  memberId: uuid("member_id").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const avatarPhotos = w.table("avatar_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  memberId: uuid("member_id").notNull(),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  /** Nur das Gesicht ohne Rahmen (für den Wichtel-Tanz) */
  faceMime: text("face_mime"),
  faceData: bytea("face_data"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const exclusions = w.table(
  "exclusions",
  {
    groupId: uuid("group_id").notNull(),
    giverId: uuid("giver_id").notNull(),
    receiverId: uuid("receiver_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.giverId, t.receiverId] })],
);

export type RoundRules = {
  households: boolean;
  noRepeatYears: number; // 0 = aus
  noMutual: boolean;
  bigCircle: boolean;
  giftsPerPerson: number; // 1 oder 2
};

export type RoundModules = {
  wishlist: boolean;
  questions: boolean;
  hints: boolean;
  giftStatus: boolean;
  countdown: boolean;
  reminders: boolean;
  guessing: boolean;
  thanksWall: boolean;
  wrapped: boolean;
  bring: boolean;
};

export type RoundStatus = "planung" | "gezogen" | "aufgeloest" | "archiviert";
export type RevealMode = "link" | "live";
export type RevealStyle = "geschenk" | "rubbellos" | "schneekugel" | "slot";

export const rounds = w.table("rounds", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").notNull(),
  year: integer("year").notNull(),
  title: text("title"),
  status: text("status").$type<RoundStatus>().notNull().default("planung"),
  imported: boolean("imported").notNull().default(false),
  budgetMin: integer("budget_min"),
  budgetMax: integer("budget_max"),
  eventAt: ts("event_at"),
  eventPlace: text("event_place"),
  variant: text("variant").notNull().default("klassisch"),
  variantNote: text("variant_note"),
  revealMode: text("reveal_mode").$type<RevealMode>().notNull().default("link"),
  revealStyle: text("reveal_style").$type<RevealStyle>().notNull().default("geschenk"),
  revealAt: ts("reveal_at"),
  rules: jsonb("rules").$type<Partial<RoundRules>>().notNull().default({}),
  modules: jsonb("modules").$type<Partial<RoundModules>>().notNull().default({}),
  drawnAt: ts("drawn_at"),
  resolvedAt: ts("resolved_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const roundMembers = w.table(
  "round_members",
  {
    roundId: uuid("round_id").notNull(),
    memberId: uuid("member_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.roundId, t.memberId] })],
);

export type GiftStatus = "offen" | "besorgt" | "verpackt";

export const assignments = w.table("assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  roundId: uuid("round_id").notNull(),
  giverId: uuid("giver_id").notNull(),
  receiverId: uuid("receiver_id").notNull(),
  revealedAt: ts("revealed_at"),
  giftStatus: text("gift_status").$type<GiftStatus>().notNull().default("offen"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const wishes = w.table("wishes", {
  id: uuid("id").primaryKey().defaultRandom(),
  memberId: uuid("member_id").notNull(),
  title: text("title").notNull(),
  url: text("url"),
  price: integer("price"),
  priority: integer("priority").notNull().default(2),
  note: text("note"),
  sort: integer("sort").notNull().default(0),
  previewTitle: text("preview_title"),
  previewImage: text("preview_image"),
  previewPrice: text("preview_price"),
  previewSite: text("preview_site"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export type MessageKind = "frage" | "antwort" | "hinweis";

export const messages = w.table("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  assignmentId: uuid("assignment_id").notNull(),
  kind: text("kind").$type<MessageKind>().notNull(),
  parentId: uuid("parent_id"),
  body: text("body").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  readAt: ts("read_at"),
});

export const guesses = w.table(
  "guesses",
  {
    roundId: uuid("round_id").notNull(),
    guesserId: uuid("guesser_id").notNull(),
    guessedId: uuid("guessed_id").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.roundId, t.guesserId, t.guessedId] })],
);

export const photos = w.table("photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  roundId: uuid("round_id").notNull(),
  memberId: uuid("member_id").notNull(),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  width: integer("width"),
  height: integer("height"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const thanksPosts = w.table("thanks_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  roundId: uuid("round_id").notNull(),
  memberId: uuid("member_id").notNull(),
  body: text("body"),
  photoId: uuid("photo_id"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const thanksReactions = w.table(
  "thanks_reactions",
  {
    postId: uuid("post_id").notNull(),
    memberId: uuid("member_id").notNull(),
    emoji: text("emoji").notNull(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.memberId, t.emoji] })],
);

export type LiveKind = "auslosung" | "aufloesung";

export const liveSessions = w.table("live_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  roundId: uuid("round_id").notNull(),
  kind: text("kind").$type<LiveKind>().notNull(),
  screenTokenHash: text("screen_token_hash").notNull(),
  screenTokenEnc: text("screen_token_enc").notNull(),
  channel: text("channel").notNull(),
  state: jsonb("state").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  endedAt: ts("ended_at"),
});

export const groupEvents = w.table("group_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").notNull(),
  roundId: uuid("round_id"),
  kind: text("kind").notNull(),
  text: text("text").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const pushSubscriptions = w.table("push_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  memberId: uuid("member_id").notNull(),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const reminderLog = w.table(
  "reminder_log",
  {
    memberId: uuid("member_id").notNull(),
    roundId: uuid("round_id").notNull(),
    kind: text("kind").notNull(),
    sentAt: ts("sent_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.memberId, t.roundId, t.kind] })],
);

export const rateLimits = w.table("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull(),
});

export type Member = typeof members.$inferSelect;
export type Group = typeof groups.$inferSelect;
export type Round = typeof rounds.$inferSelect;
export type Assignment = typeof assignments.$inferSelect;
export type Wish = typeof wishes.$inferSelect;
export type Account = typeof accounts.$inferSelect;

// ------------------------------------------------------------------ Mit-Organisatoren
export const groupAdmins = w.table(
  "group_admins",
  {
    groupId: uuid("group_id").notNull(),
    accountId: uuid("account_id").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.accountId] })],
);

export const adminInvites = w.table("admin_invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").notNull(),
  tokenHash: text("token_hash").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  usedBy: uuid("used_by"),
});

// ------------------------------------------------------------------ Mitbring-Liste
export type BringCategory = "essen" | "trinken" | "spiele" | "deko" | "sonstiges";

export const bringItems = w.table("bring_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  roundId: uuid("round_id").notNull(),
  title: text("title").notNull(),
  category: text("category").$type<BringCategory>().notNull().default("essen"),
  memberId: uuid("member_id"),
  createdBy: uuid("created_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
});
export type BringItem = typeof bringItems.$inferSelect;
