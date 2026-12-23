-- Tidy-up found in the final check. NOT YET APPLIED to the live project: review first.
-- academy_has_files_access and academy_pdf_open (added with the access windows) could be called by signed-out visitors through the API.
-- They only ever answer "false" for a visitor, but every other access check is already limited to signed-in students, so these match.
-- Signed-in students keep access, so the storage rules for PDFs and downloads keep working.
revoke execute on function public.academy_has_files_access(uuid) from public, anon;
revoke execute on function public.academy_pdf_open(uuid) from public, anon;
grant execute on function public.academy_has_files_access(uuid) to authenticated;
grant execute on function public.academy_pdf_open(uuid) to authenticated;
