-- Perfil: dados pedidos pelo programa e foto.
--
-- Públicos para quem está logado (perfis): nome completo, foto, instituição, hélice, cidade.
-- Só para quem divide grupo e para o Admin (perfis_contato): e-mail, telefone e data de nascimento.
-- E-mail de login só muda pelo Admin (servidor). Cada um edita o resto do próprio perfil.
--
-- Foto: bucket público "avatares", cada pessoa grava só na própria pasta ({usuario}/...).

alter table public.perfis
  add column instituicao text check (instituicao is null or length(instituicao) <= 120),
  add column helice text check (helice is null or helice in ('governo', 'academia', 'empresa', 'sociedade_civil'));

alter table public.perfis_contato
  add column nascimento date check (nascimento is null or nascimento between date '1900-01-01' and current_date);

grant update (instituicao, helice) on public.perfis to authenticated;
grant update (nascimento) on public.perfis_contato to authenticated;

-- Storage só existe no Supabase (o teste local roda sem ele).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('avatares', 'avatares', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;

    execute $p$
      create policy avatares_gravar on storage.objects for insert to authenticated
      with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$;
    execute $p$
      create policy avatares_trocar on storage.objects for update to authenticated
      using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$;
    execute $p$
      create policy avatares_apagar on storage.objects for delete to authenticated
      using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$;
  end if;
end;
$$;
