-- Security hardening found in the repo audit. APPLIED to the live project on 2026-12-23 (recorded there as security_hardening). Do not run it again.
-- 1. A signed-in user could insert their own profiles row with role 'admin', which made is_admin() true for them
--    (the old store tables: products, categories, media, orders, and the product-images bucket). Customers only now.
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and role = 'customer');

-- 2. is_admin() had its search_path set twice ("public, public"). Pin it once.
alter function public.is_admin() set search_path = public;

-- 3. A trigger function does not need to be callable from the API. The trigger itself keeps working.
revoke execute on function public.academy_support_before_insert() from public, anon, authenticated;

-- 4. Public image buckets: images only, at most 5 MB each. (Admins upload thumbnails and product pictures.)
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif']
where id in ('academy-thumbs', 'product-images');
