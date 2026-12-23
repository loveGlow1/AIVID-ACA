-- Access windows: a plan can open the VIDEO for fewer days than its PDF and downloads, and the video can be renewed on its own.
-- APPLIED to the live project on 2026-12-23 (recorded there as access_windows); the academy-pay checkout function was deployed with it. Do not run it again.
--
-- The AI Video Discovery plan (and course): 14 days of video, 30 days of PDF and downloads. After the video ends the student can renew it
-- for 3,000 naira (video opens again until day 30). After day 30 everything is locked and the full price applies again (a new month).
-- Lifetime stays only on the Premium Bundle. Every other plan and course keeps its current terms.

-- 1. The settings
alter table public.academy_courses
  add column if not exists video_days integer check (video_days is null or video_days > 0),
  add column if not exists renewal_price_ngn integer check (renewal_price_ngn is null or renewal_price_ngn > 0);
alter table public.academy_packages
  add column if not exists video_days integer check (video_days is null or video_days > 0);
-- the day a purchase's video ends (the PDF and downloads follow expires_at). Empty means the video follows expires_at too.
alter table public.academy_purchases add column if not exists video_expires_at timestamptz;
-- a video renewal is its own kind of order
alter table public.academy_orders drop constraint if exists academy_orders_kind_check;
alter table public.academy_orders add constraint academy_orders_kind_check check (kind in ('course', 'package', 'renewal'));

-- 2. Who may watch the video, and who may open PDFs and downloads
create or replace function public.academy_has_access(p_course uuid)
returns boolean language sql stable security definer set search_path = '' as $function$
  select exists (
    select 1 from public.academy_purchases p
    where p.user_id = (select auth.uid()) and p.course_id = p_course and p.expires_at > now()
      and (p.video_expires_at is null or p.video_expires_at > now())
      and (
        p.viewing_days_allowed is null
        or exists (select 1 from public.academy_view_days v where v.user_id = p.user_id and v.course_id = p.course_id and v.day = public.academy_lagos_today())
        or (select count(*) from public.academy_view_days v where v.purchase_id = p.id) < p.viewing_days_allowed
      )
  );
$function$;

create or replace function public.academy_has_files_access(p_course uuid)
returns boolean language sql stable security definer set search_path = '' as $function$
  select exists (
    select 1 from public.academy_purchases p
    where p.user_id = (select auth.uid()) and p.course_id = p_course and p.expires_at > now()
      and (
        p.viewing_days_allowed is null
        or exists (select 1 from public.academy_view_days v where v.user_id = p.user_id and v.course_id = p.course_id and v.day = public.academy_lagos_today())
        or (select count(*) from public.academy_view_days v where v.purchase_id = p.id) < p.viewing_days_allowed
      )
  );
$function$;

create or replace function public.academy_pdf_open(p_lesson uuid)
returns boolean language sql stable security definer set search_path = '' as $function$
  select exists (
    select 1 from public.academy_lessons l
    where l.id = p_lesson
      and public.academy_has_files_access(l.course_id)
      and (
        not exists (select 1 from public.academy_lesson_packages t where t.lesson_id = l.id)
        or exists (
          select 1 from public.academy_purchases p
          where p.user_id = (select auth.uid()) and p.course_id = l.course_id and p.expires_at > now()
            and (p.package_id is null or exists (select 1 from public.academy_lesson_packages t where t.lesson_id = l.id and t.package_id = p.package_id))
        )
      )
  );
$function$;

-- downloads are logged against the PDF and downloads window
create or replace function public.academy_log_download(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare v_course uuid; v_title text;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if p_kind = 'file' then
    select course_id, title into v_course, v_title from public.academy_course_files where id = p_id;
  elsif p_kind = 'pdf' then
    select course_id, title || ' (PDF guide)' into v_course, v_title from public.academy_lessons where id = p_id and pdf_path is not null;
  else
    raise exception 'videos cannot be downloaded';
  end if;
  if v_course is null then raise exception 'file not found'; end if;
  if not public.academy_has_files_access(v_course) then raise exception 'no access'; end if;
  insert into public.academy_downloads (user_id, course_id, item_kind, item_id, title)
  values ((select auth.uid()), v_course, p_kind, p_id, v_title);
end $function$;

drop policy if exists "students read purchased course files" on storage.objects;
create policy "students read purchased course files" on storage.objects for select to authenticated
  using (bucket_id = 'academy-files' and exists (select 1 from public.academy_course_files f where f.file_path = objects.name and public.academy_has_files_access(f.course_id)));
drop policy if exists "students read purchased pdfs" on storage.objects;
create policy "students read purchased pdfs" on storage.objects for select to authenticated
  using (bucket_id = 'academy-files' and exists (select 1 from public.academy_lessons l where l.pdf_path = objects.name and public.academy_pdf_open(l.id)));

-- 3. Buying and renewing
create or replace function public.academy_fulfil_order(p_reference text, p_user uuid, p_new_user boolean)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  o public.academy_orders; v_days integer; v_view integer; v_vid integer; c record; v_start timestamptz; v_first boolean := true; n integer;
begin
  select * into o from public.academy_orders where reference = p_reference for update;
  if not found then raise exception 'unknown order'; end if;
  if o.status = 'paid' then return; end if;

  if o.kind = 'renewal' then
    -- the video opens again until the end of the month (the PDF and downloads window does not move)
    update public.academy_purchases set video_expires_at = expires_at
    where user_id = p_user and course_id = o.course_id
      and video_expires_at is not null and video_expires_at <= now() and expires_at > now();
    get diagnostics n = row_count;
    if n = 0 and not exists (select 1 from public.academy_purchases where user_id = p_user and course_id = o.course_id and expires_at > now() and (video_expires_at is null or video_expires_at > now())) then
      raise exception 'nothing to renew'; -- the month ended before the payment arrived: the order stays pending for support to settle
    end if;
    update public.academy_orders set status = 'paid', paid_at = now(), user_id = p_user, created_account = p_new_user where id = o.id;
    return;
  end if;

  if o.kind = 'course' then
    select access_days, viewing_days, video_days into v_days, v_view, v_vid from public.academy_courses where id = o.course_id;
  else
    select access_days, viewing_days, video_days into v_days, v_view, v_vid from public.academy_packages where id = o.package_id;
  end if;
  v_days := coalesce(v_days, 31);
  for c in
    select co.id as course_id from public.academy_courses co
    where (o.kind = 'course' and co.id = o.course_id)
       or (o.kind = 'package' and exists (select 1 from public.academy_packages pk where pk.id = o.package_id and pk.scope = 'all') and co.published)
       or (o.kind = 'package' and exists (select 1 from public.academy_package_courses pc where pc.package_id = o.package_id and pc.course_id = co.id))
  loop
    if v_view is null then
      select greatest(now(), coalesce(max(expires_at), now())) into v_start from public.academy_purchases where user_id = p_user and course_id = c.course_id;
    else
      v_start := now();
    end if;
    insert into public.academy_purchases(user_id, course_id, expires_at, amount_ngn, order_id, viewing_days_allowed, package_id, video_expires_at)
    values (p_user, c.course_id, v_start + make_interval(days => v_days), case when v_first then o.amount_ngn else 0 end, o.id, v_view,
            case when o.kind = 'package' then o.package_id else null end,
            case when v_vid is null then null else v_start + make_interval(days => v_vid) end);
    v_first := false;
  end loop;
  update public.academy_orders set status = 'paid', paid_at = now(), user_id = p_user, created_account = p_new_user where id = o.id;
end $function$;

-- 4. The AI Video Discovery plan and course
update public.academy_courses set access_days = 30, viewing_days = null, video_days = 14, renewal_price_ngn = 3000 where slug = 'ai-video-discovery';
update public.academy_packages set access_days = 30, viewing_days = null, video_days = 14 where title = 'Discovery Plan';
