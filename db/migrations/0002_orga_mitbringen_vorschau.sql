-- Wichtelwerk · Migration 0002
-- Mit-Organisatoren, Einladungslinks dafür, Mitbring-Liste und Link-Vorschau für Wünsche.

-- ---------------------------------------------------------------- Mit-Organisatoren
create table wichteln.group_admins (
  group_id   uuid not null references wichteln.groups (id) on delete cascade,
  account_id uuid not null references wichteln.accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, account_id)
);
create index group_admins_account_idx on wichteln.group_admins (account_id);

-- Einladungslinks (gespeichert wird nur der Hash), einmal nutzbar, mit Ablaufdatum
create table wichteln.admin_invites (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references wichteln.groups (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz,
  used_by    uuid references wichteln.accounts (id) on delete set null
);
create index admin_invites_group_idx on wichteln.admin_invites (group_id);
create index admin_invites_used_by_idx on wichteln.admin_invites (used_by);

-- ---------------------------------------------------------------- Mitbring-Liste
-- member_id = wer es mitbringt (null: noch gesucht), created_by = wer es eingetragen hat (null: Organisator)
create table wichteln.bring_items (
  id         uuid primary key default gen_random_uuid(),
  round_id   uuid not null references wichteln.rounds (id) on delete cascade,
  title      text not null,
  category   text not null default 'essen',
  member_id  uuid references wichteln.members (id) on delete set null,
  created_by uuid references wichteln.members (id) on delete set null,
  created_at timestamptz not null default now()
);
create index bring_items_round_idx on wichteln.bring_items (round_id);
create index bring_items_member_idx on wichteln.bring_items (member_id);
create index bring_items_created_by_idx on wichteln.bring_items (created_by);

-- ---------------------------------------------------------------- Link-Vorschau
alter table wichteln.wishes
  add column preview_title text,
  add column preview_image text,
  add column preview_price text,
  add column preview_site  text;

-- ---------------------------------------------------------------- Rechte & RLS (wie 0001)
grant select, insert, update, delete on wichteln.group_admins, wichteln.admin_invites, wichteln.bring_items to wichteln_app;

do $$
declare
  t text;
begin
  foreach t in array array['group_admins', 'admin_invites', 'bring_items'] loop
    execute format('alter table wichteln.%I enable row level security', t);
    execute format(
      'create policy wichteln_app_all on wichteln.%I for all to wichteln_app using (true) with check (true)', t);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on wichteln.group_admins, wichteln.admin_invites, wichteln.bring_items from anon, authenticated;
  end if;
end $$;
