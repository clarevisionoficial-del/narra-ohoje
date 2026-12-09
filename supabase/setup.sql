-- Ofertas em Vídeo — configuração do Supabase (rode 1 vez em SQL Editor > New query > Run)
-- Cria o "armário" privado onde ficam os vídeos de cada cliente.
-- Cada cliente só vê, salva e apaga os vídeos da própria pasta (<id do usuário>/...).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 52428800, array['video/mp4', 'video/webm'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "videos: ver os proprios" on storage.objects;
drop policy if exists "videos: salvar os proprios" on storage.objects;
drop policy if exists "videos: apagar os proprios" on storage.objects;

create policy "videos: ver os proprios" on storage.objects for select to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "videos: salvar os proprios" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "videos: apagar os proprios" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
