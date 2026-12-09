-- Wichtelwerk · Migration 0003
-- Eigene Profilbilder (Selfie oder Foto mit weihnachtlichem Rahmen) statt Emoji.
-- Das Emoji in members.avatar bleibt als Ersatz bestehen.

create table wichteln.avatar_photos (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references wichteln.members (id) on delete cascade,
  mime       text not null,
  data       bytea not null,
  created_at timestamptz not null default now()
);
create index avatar_photos_member_idx on wichteln.avatar_photos (member_id);

alter table wichteln.members
  add column photo_id uuid references wichteln.avatar_photos (id) on delete set null;
create index members_photo_idx on wichteln.members (photo_id);

-- ---------------------------------------------------------------- Rechte & RLS (wie 0001)
grant select, insert, update, delete on wichteln.avatar_photos to wichteln_app;
alter table wichteln.avatar_photos enable row level security;
create policy wichteln_app_all on wichteln.avatar_photos for all to wichteln_app using (true) with check (true);
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on wichteln.avatar_photos from anon, authenticated;
  end if;
end $$;
