-- PR 1: modules, lesson goals and lesson descriptions.
-- NOT APPLIED. Show this file to the owner first. Run it once, in the Supabase SQL editor or with `supabase db push`.
-- It runs as one transaction: if any step fails, or if it is run a second time, it stops with an error and changes nothing.
-- Nothing here removes or rewrites existing data. Lessons with no module keep working exactly as before.

begin;

-- 1. Modules: a named group of lessons inside one course (for example "Lesson 1: Your first cinematic AI video").
create table if not exists public.academy_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  position integer not null default 0,
  title text not null check (char_length(title) between 1 and 120),
  summary text not null default '' check (char_length(summary) <= 400),
  created_at timestamptz not null default now()
);
create index if not exists academy_modules_course_idx on public.academy_modules (course_id, position);
alter table public.academy_modules enable row level security;

create policy "admins manage modules" on public.academy_modules
  for all to authenticated
  using (public.academy_is_admin()) with check (public.academy_is_admin());

create policy "read modules of visible courses" on public.academy_modules
  for select to authenticated
  using (public.academy_is_admin() or exists (select 1 from public.academy_courses c where c.id = academy_modules.course_id and c.published));

create policy "visitors read modules of published courses" on public.academy_modules
  for select to anon
  using (exists (select 1 from public.academy_courses c where c.id = academy_modules.course_id and c.published));

-- 2. Lessons: an optional module, a one-sentence goal and a short description.
--    These are shown to everyone who can see the course outline. Do not put paid-only content in them.
alter table public.academy_lessons
  add column if not exists module_id uuid references public.academy_modules(id) on delete set null,
  add column if not exists goal text not null default '' check (char_length(goal) <= 200),
  add column if not exists description text not null default '' check (char_length(description) <= 1200);
create index if not exists academy_lessons_module_idx on public.academy_lessons (module_id);

-- 3. The public outline now also returns the module and the goal.
--    The returned columns change, so the function is dropped and made again with the same grants as before.
drop function if exists public.academy_course_outline(uuid);
create function public.academy_course_outline(p_course uuid)
returns table("position" integer, id uuid, title text, duration_seconds integer, is_preview boolean, has_video boolean, has_pdf boolean, module_id uuid, goal text)
language sql stable security definer set search_path to ''
as $function$
  select l.position, l.id, l.title, l.duration_seconds, l.is_preview, (l.video_path is not null), (l.pdf_path is not null), l.module_id, l.goal
  from public.academy_lessons l join public.academy_courses c on c.id = l.course_id
  where l.course_id = p_course and c.published
  order by l.position, l.created_at;
$function$;
revoke all on function public.academy_course_outline(uuid) from public;
grant execute on function public.academy_course_outline(uuid) to anon, authenticated, service_role;

commit;
