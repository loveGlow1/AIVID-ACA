-- Room for each course's opening preview (courses.preview_path, already in the table) and its quick "What you'll make" clips.
-- APPLIED to the live project on 2026-12-23 (recorded there as preview_showcase). Do not run it again.
-- The clips live in the public academy-previews bucket (admins write, anyone can watch), like the opening preview.
create table if not exists public.academy_showcase (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 80),
  video_path text not null,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  position integer not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists academy_showcase_course_idx on public.academy_showcase (course_id, position);
alter table public.academy_showcase enable row level security;

create policy "anyone sees the showcase of published courses" on public.academy_showcase
  for select to anon, authenticated
  using (exists (select 1 from public.academy_courses c where c.id = academy_showcase.course_id and c.published));
create policy "admins manage the showcase" on public.academy_showcase
  for all to authenticated
  using ((select public.academy_is_admin())) with check ((select public.academy_is_admin()));
