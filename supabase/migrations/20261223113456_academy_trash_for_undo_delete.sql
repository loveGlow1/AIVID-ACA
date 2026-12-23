-- "Recently deleted": a copy of a course, lesson or video is kept here before it is deleted, so the admin can restore it.
-- APPLIED to the live project on 2026-12-23 (recorded there as version 20261223113456). Do not run it again.
-- Admin only. The payload holds the deleted rows; the video and PDF files are left in storage until "Delete for good".
create table if not exists public.academy_trash (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('course', 'lesson')),
  title text not null,
  summary text not null default '',
  payload jsonb not null,
  deleted_at timestamptz not null default now(),
  deleted_by uuid default auth.uid()
);
create index if not exists academy_trash_deleted_idx on public.academy_trash (deleted_at desc);
alter table public.academy_trash enable row level security;

create policy "admins manage trash" on public.academy_trash
  for all to authenticated
  using (public.academy_is_admin()) with check (public.academy_is_admin());
