-- MVP photo storage: images live in Postgres instead of public/uploads (Vercel
-- does not keep files the app writes). Profiles keep storing paths; new ones are
-- /photos/<id>.<ext>, served by src/routes/photos/$id.ts. Links are public but
-- unguessable (random UUID), as /uploads files were.
-- 135000 bytes = the 180000 base64 characters cleanPhotos already allows.

create table if not exists photo_files (
  id text primary key,
  owner_id text not null references profiles(user_id),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  bytes bytea not null check (octet_length(bytes) between 1 and 135000),
  created_at timestamptz not null default now()
);

create index if not exists photo_files_owner on photo_files (owner_id);
