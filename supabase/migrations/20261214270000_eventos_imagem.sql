-- Imagem do evento (capa ou flyer).
--
-- Quem cria ou gerencia o evento põe ou troca a imagem (mesma regra de editar o evento).
-- Arquivo: bucket público "eventos", cada pessoa grava só na própria pasta ({usuario}/...).

alter table public.eventos
  add column imagem_url text check (imagem_url is null or (length(imagem_url) <= 500 and imagem_url ~ '^https://'));

grant update (imagem_url) on public.eventos to authenticated;

create or replace view public.agenda
with (security_invoker = true)
as
select
  e.id, e.tipo, e.titulo, e.descricao, e.inicio, e.fim, e.local, e.link_online, e.alcance,
  e.criado_por,
  coalesce(
    e.criado_por = auth.uid()
    or e.alcance = 'todos'
    or (e.alcance in ('grupos', 'pessoas') and privado.evento_e_para_mim(e.id))
    or (e.alcance = 'publico' and p.resposta = 'vou'),
    false
  ) as na_minha,
  coalesce(
    (select array_agg(d.grupo_id) from public.eventos_destinos d where d.evento_id = e.id and d.grupo_id is not null),
    '{}'
  ) as grupos,
  p.resposta as minha_resposta,
  e.categorias,
  privado.gerencio_evento(e.id) as posso_editar,
  e.lembrar_1_dia_antes,
  e.imagem_url
from public.eventos e
left join public.presencas p on p.evento_id = e.id and p.usuario_id = auth.uid();

-- Storage só existe no Supabase (o teste local roda sem ele).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('eventos', 'eventos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;

    execute $p$
      create policy eventos_imagem_gravar on storage.objects for insert to authenticated
      with check (bucket_id = 'eventos' and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$;
    execute $p$
      create policy eventos_imagem_apagar on storage.objects for delete to authenticated
      using (bucket_id = 'eventos' and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$;
  end if;
end;
$$;
