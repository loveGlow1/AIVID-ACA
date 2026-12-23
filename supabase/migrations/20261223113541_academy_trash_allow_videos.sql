-- APPLIED to the live project on 2026-12-23 (recorded there as version 20261223113541). Do not run it again.
-- The trash can also hold a deleted lesson video (the file stays in storage), so "video" is an allowed kind.
alter table public.academy_trash drop constraint if exists academy_trash_kind_check;
alter table public.academy_trash add constraint academy_trash_kind_check check (kind in ('course', 'lesson', 'video'));
