-- PR 2: captions and transcripts.
-- APPLIED to the live project on 2026-12-23 (recorded there as version 20261223110048). Do not run it again.
-- Caption text (WebVTT) and an optional hand-written transcript live in their own table, NOT on academy_lessons,
-- because any signed-in user can read academy_lessons rows of published courses and this text must not leak.
-- Readable only when the lesson can be opened (academy_lesson_open) or is a published free preview. Admins can edit.

create table if not exists public.academy_lesson_content (
  lesson_id uuid primary key references public.academy_lessons(id) on delete cascade,
  captions_vtt text not null default '' check (char_length(captions_vtt) <= 200000),
  transcript text not null default '' check (char_length(transcript) <= 100000),
  updated_at timestamptz not null default now()
);
alter table public.academy_lesson_content enable row level security;

create policy "admins manage lesson content" on public.academy_lesson_content
  for all to authenticated
  using (public.academy_is_admin()) with check (public.academy_is_admin());

create policy "read content of open lessons and free previews" on public.academy_lesson_content
  for select to authenticated
  using (
    public.academy_lesson_open(lesson_id)
    or exists (select 1 from public.academy_lessons l join public.academy_courses c on c.id = l.course_id
               where l.id = academy_lesson_content.lesson_id and l.is_preview and c.published)
  );

create policy "visitors read content of free previews" on public.academy_lesson_content
  for select to anon
  using (exists (select 1 from public.academy_lessons l join public.academy_courses c on c.id = l.course_id
                 where l.id = academy_lesson_content.lesson_id and l.is_preview and c.published));
