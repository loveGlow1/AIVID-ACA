-- Live classes: a course can be taught live (Zoom and Telegram) while its recorded lessons are being prepared.
-- APPLIED to the live project on 2026-12-23 (recorded there as live_classes). Do not run it again.
-- 1. How a course is delivered. 'recorded' (the default) is every course today; 'live' can be sold without videos.
alter table public.academy_courses
  add column if not exists delivery text not null default 'recorded'
  check (delivery in ('recorded', 'live'));

-- 2. A plan is for sale when each of its published courses is either live or has a real video behind it.
create or replace function public.academy_ready_packages()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $function$
  select pk.id from public.academy_packages pk
  where pk.published and (
    (pk.scope = 'all'
      and exists (select 1 from public.academy_courses c where c.published)
      and not exists (select 1 from public.academy_courses c where c.published
                      and c.delivery <> 'live'
                      and not exists (select 1 from public.academy_lessons l where l.course_id = c.id and l.video_path is not null)))
    or
    (pk.scope = 'selected'
      and exists (select 1 from public.academy_package_courses pc join public.academy_courses c on c.id = pc.course_id and c.published where pc.package_id = pk.id)
      and not exists (select 1 from public.academy_package_courses pc join public.academy_courses c on c.id = pc.course_id and c.published
                      where pc.package_id = pk.id
                      and c.delivery <> 'live'
                      and not exists (select 1 from public.academy_lessons l where l.course_id = c.id and l.video_path is not null)))
  );
$function$;

-- 3. The three courses without recordings yet are taught live for now.
update public.academy_courses set
  delivery = 'live',
  badge = 'Live classes',
  description = case slug
    when 'ai-movie-starter' then 'Live classes on Zoom and Telegram. Your tutor teaches this course live until the recorded lessons are ready. Planned topics: cinematic AI scenes, keeping the same character across shots, and planning a story with storyboards.'
    when 'ai-video-mastery' then 'Live classes on Zoom and Telegram. Your tutor teaches this course live until the recorded lessons are ready. Planned topics: a professional AI video workflow, editing AI footage, and finishing commercials.'
    else 'Live classes on Zoom and Telegram. Your tutor teaches the courses live until the recorded lessons are ready. This bundle includes AI Movie Starter and AI Video Mastery.'
  end
where slug in ('ai-movie-starter', 'ai-video-mastery', 'complete-ai-video-bundle');
