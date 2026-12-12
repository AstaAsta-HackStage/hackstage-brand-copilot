-- ============================================================================
-- concept-images bucket (owner: P1) — pregenerated storyboard visuals for TikTokConcept.imageUrl
--   public · jpeg/png/webp · 5 MB · public read · writes by service role only
--   (no insert/update/delete policy for anon/authenticated: only the service-role key, which
--    bypasses RLS, can upload — P3 pregenerates server-side or via a script).
-- Idempotent: safe to run twice.
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('concept-images', 'concept-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'hackstage concept-images read'
  ) then
    create policy "hackstage concept-images read" on storage.objects
      for select to public
      using (bucket_id = 'concept-images');
  end if;
end
$$;
