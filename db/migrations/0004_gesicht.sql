-- Wichtelwerk · Migration 0004
-- Zum Profilbild zusätzlich das reine Gesicht (ohne Rahmen) – für den Wichtel-Tanz.
alter table wichteln.avatar_photos
  add column face_mime text,
  add column face_data bytea;
