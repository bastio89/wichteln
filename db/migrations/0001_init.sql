-- Wichtelwerk: eigenes Schema, getrennt von allen anderen Apps im Projekt.
-- Zugriff ausschließlich über die Rolle wichteln_app (serverseitig).

create schema if not exists wichteln;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'wichteln_app') then
    create role wichteln_app nologin;
  end if;
end $$;

-- ---------------------------------------------------------------- Konten
create table wichteln.accounts (
  id            uuid primary key default gen_random_uuid(),
  username      text not null,
  display_name  text not null,
  password_hash text,
  created_at    timestamptz not null default now()
);
create unique index accounts_username_key on wichteln.accounts (lower(username));

create table wichteln.account_sessions (
  token_hash  text primary key,
  account_id  uuid not null references wichteln.accounts (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index account_sessions_account_idx on wichteln.account_sessions (account_id);

create table wichteln.passkeys (
  id           text primary key,
  account_id   uuid not null references wichteln.accounts (id) on delete cascade,
  public_key   text not null,
  counter      bigint not null default 0,
  transports   text[] not null default '{}',
  device_name  text,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);
create index passkeys_account_idx on wichteln.passkeys (account_id);

create table wichteln.recovery_codes (
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references wichteln.accounts (id) on delete cascade,
  code_hash  text not null,
  used_at    timestamptz
);
create index recovery_codes_account_idx on wichteln.recovery_codes (account_id);

-- ---------------------------------------------------------------- Gruppen
create table wichteln.groups (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  owner_account_id uuid not null references wichteln.accounts (id) on delete cascade,
  join_code        text not null unique,
  join_open        boolean not null default true,
  theme            text not null default 'weihnachten',
  created_at       timestamptz not null default now()
);
create index groups_owner_idx on wichteln.groups (owner_account_id);

create table wichteln.members (
  id                 uuid primary key default gen_random_uuid(),
  group_id           uuid not null references wichteln.groups (id) on delete cascade,
  name               text not null,
  avatar             text not null default '🎅',
  household          text,
  guardian_member_id uuid references wichteln.members (id) on delete set null,
  account_id         uuid references wichteln.accounts (id) on delete set null,
  token_hash         text not null unique,
  token_enc          text not null,
  claimed_at         timestamptz,
  last_seen_at       timestamptz,
  profile            jsonb not null default '{}'::jsonb,
  created_at         timestamptz not null default now(),
  removed_at         timestamptz
);
create index members_group_idx on wichteln.members (group_id);
create index members_account_idx on wichteln.members (account_id);

-- Ausschlüsse gelten für die Gruppe über alle Runden (gerichtet: giver darf receiver nicht ziehen)
create table wichteln.exclusions (
  group_id    uuid not null references wichteln.groups (id) on delete cascade,
  giver_id    uuid not null references wichteln.members (id) on delete cascade,
  receiver_id uuid not null references wichteln.members (id) on delete cascade,
  primary key (giver_id, receiver_id)
);
create index exclusions_group_idx on wichteln.exclusions (group_id);

-- ---------------------------------------------------------------- Runden
create table wichteln.rounds (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references wichteln.groups (id) on delete cascade,
  year         integer not null,
  title        text,
  status       text not null default 'planung'
               check (status in ('planung', 'gezogen', 'aufgeloest', 'archiviert')),
  imported     boolean not null default false,
  budget_min   integer,
  budget_max   integer,
  event_at     timestamptz,
  event_place  text,
  variant      text not null default 'klassisch',
  variant_note text,
  reveal_mode  text not null default 'link' check (reveal_mode in ('link', 'live')),
  reveal_style text not null default 'geschenk',
  reveal_at    timestamptz,
  rules        jsonb not null default '{}'::jsonb,
  modules      jsonb not null default '{}'::jsonb,
  drawn_at     timestamptz,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index rounds_group_idx on wichteln.rounds (group_id);

create table wichteln.round_members (
  round_id  uuid not null references wichteln.rounds (id) on delete cascade,
  member_id uuid not null references wichteln.members (id) on delete cascade,
  primary key (round_id, member_id)
);
create index round_members_member_idx on wichteln.round_members (member_id);

create table wichteln.assignments (
  id          uuid primary key default gen_random_uuid(),
  round_id    uuid not null references wichteln.rounds (id) on delete cascade,
  giver_id    uuid not null references wichteln.members (id) on delete cascade,
  receiver_id uuid not null references wichteln.members (id) on delete cascade,
  revealed_at timestamptz,
  gift_status text not null default 'offen' check (gift_status in ('offen', 'besorgt', 'verpackt')),
  created_at  timestamptz not null default now(),
  unique (round_id, giver_id, receiver_id)
);
create index assignments_round_idx on wichteln.assignments (round_id);
create index assignments_giver_idx on wichteln.assignments (giver_id);
create index assignments_receiver_idx on wichteln.assignments (receiver_id);

-- ---------------------------------------------------------------- Wunschliste
create table wichteln.wishes (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references wichteln.members (id) on delete cascade,
  title      text not null,
  url        text,
  price      integer,
  priority   integer not null default 2,
  note       text,
  sort       integer not null default 0,
  created_at timestamptz not null default now()
);
create index wishes_member_idx on wichteln.wishes (member_id);

-- ---------------------------------------------------------------- Anonyme Nachrichten
-- frage:   Schenker -> Beschenkter
-- antwort: Beschenkter -> Schenker (parent_id = frage)
-- hinweis: Schenker -> Beschenkter (Rätsel-Tipp über sich selbst)
create table wichteln.messages (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references wichteln.assignments (id) on delete cascade,
  kind          text not null check (kind in ('frage', 'antwort', 'hinweis')),
  parent_id     uuid references wichteln.messages (id) on delete cascade,
  body          text not null,
  created_at    timestamptz not null default now(),
  read_at       timestamptz
);
create index messages_assignment_idx on wichteln.messages (assignment_id);

-- ---------------------------------------------------------------- Rate-Spiel
create table wichteln.guesses (
  round_id   uuid not null references wichteln.rounds (id) on delete cascade,
  guesser_id uuid not null references wichteln.members (id) on delete cascade,
  guessed_id uuid not null references wichteln.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (round_id, guesser_id, guessed_id)
);

-- ---------------------------------------------------------------- Danke-Wand
create table wichteln.photos (
  id         uuid primary key default gen_random_uuid(),
  round_id   uuid not null references wichteln.rounds (id) on delete cascade,
  member_id  uuid not null references wichteln.members (id) on delete cascade,
  mime       text not null,
  data       bytea not null,
  width      integer,
  height     integer,
  created_at timestamptz not null default now()
);
create index photos_round_idx on wichteln.photos (round_id);

create table wichteln.thanks_posts (
  id         uuid primary key default gen_random_uuid(),
  round_id   uuid not null references wichteln.rounds (id) on delete cascade,
  member_id  uuid not null references wichteln.members (id) on delete cascade,
  body       text,
  photo_id   uuid references wichteln.photos (id) on delete set null,
  created_at timestamptz not null default now()
);
create index thanks_posts_round_idx on wichteln.thanks_posts (round_id);

create table wichteln.thanks_reactions (
  post_id   uuid not null references wichteln.thanks_posts (id) on delete cascade,
  member_id uuid not null references wichteln.members (id) on delete cascade,
  emoji     text not null,
  primary key (post_id, member_id, emoji)
);

-- ---------------------------------------------------------------- Live-Show
create table wichteln.live_sessions (
  id                uuid primary key default gen_random_uuid(),
  round_id          uuid not null references wichteln.rounds (id) on delete cascade,
  kind              text not null check (kind in ('auslosung', 'aufloesung')),
  screen_token_hash text not null unique,
  screen_token_enc  text not null,
  channel           text not null unique,
  state             jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  ended_at          timestamptz
);
create index live_sessions_round_idx on wichteln.live_sessions (round_id);

-- ---------------------------------------------------------------- Ereignisse (für Transparenz)
create table wichteln.group_events (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references wichteln.groups (id) on delete cascade,
  round_id   uuid references wichteln.rounds (id) on delete cascade,
  kind       text not null,
  text       text not null,
  created_at timestamptz not null default now()
);
create index group_events_group_idx on wichteln.group_events (group_id);

-- ---------------------------------------------------------------- Push & Erinnerungen
create table wichteln.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references wichteln.members (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_member_idx on wichteln.push_subscriptions (member_id);

create table wichteln.reminder_log (
  member_id uuid not null references wichteln.members (id) on delete cascade,
  round_id  uuid not null references wichteln.rounds (id) on delete cascade,
  kind      text not null,
  sent_at   timestamptz not null default now(),
  primary key (member_id, round_id, kind)
);

-- ---------------------------------------------------------------- Missbrauchsschutz
create table wichteln.rate_limits (
  key          text primary key,
  window_start timestamptz not null,
  count        integer not null
);

-- ---------------------------------------------------------------- Rechte & RLS
grant usage on schema wichteln to wichteln_app;
grant select, insert, update, delete on all tables in schema wichteln to wichteln_app;
alter default privileges in schema wichteln grant select, insert, update, delete on tables to wichteln_app;

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'wichteln' loop
    execute format('alter table wichteln.%I enable row level security', t);
    execute format(
      'create policy wichteln_app_all on wichteln.%I for all to wichteln_app using (true) with check (true)', t);
  end loop;
  -- Öffentliche Supabase-Rollen bekommen ausdrücklich keinen Zugriff.
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on schema wichteln from anon, authenticated;
    revoke all on all tables in schema wichteln from anon, authenticated;
  end if;
end $$;
