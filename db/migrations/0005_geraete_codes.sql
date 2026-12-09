-- Wichtelwerk · Migration 0005
-- Geräte-Codes: kurzlebige, einmal verwendbare Codes, um die eigene Wichtel-Seite auf einem
-- weiteren Gerät (z. B. als App auf dem Handy) zu öffnen. Gespeichert wird nur ein HMAC des Codes.

create table wichteln.device_codes (
  code_hash  text primary key,
  member_id  uuid not null references wichteln.members (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index device_codes_member_idx on wichteln.device_codes (member_id);
create index device_codes_expires_idx on wichteln.device_codes (expires_at);

-- ---------------------------------------------------------------- Rechte & RLS (wie 0001)
grant select, insert, update, delete on wichteln.device_codes to wichteln_app;
alter table wichteln.device_codes enable row level security;
create policy wichteln_app_all on wichteln.device_codes for all to wichteln_app using (true) with check (true);
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on wichteln.device_codes from anon, authenticated;
  end if;
end $$;
