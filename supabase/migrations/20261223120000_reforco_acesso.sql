-- Reforço das regras de acesso (varredura de segurança de 2026-12-23).
--
-- 1. Senha nova pelo coordenador: só para quem está apenas nos grupos que ele coordena.
-- 2. Pessoa inativa deixa de ler e gravar nas tabelas na hora, também pela API (não só na tela).
-- 3. Permissões explícitas nas tabelas criadas depois de 2026-12-15, e nada automático nas próximas.
-- 4. Push só para os serviços oficiais dos navegadores.
-- 5. Endereços de imagem e de rede social conferidos no banco, não só na tela.

-- ---------------------------------------------------------------------------
-- 1. Quem pode gerar senha nova
-- ---------------------------------------------------------------------------

-- Quem está em mais de um grupo, ou coordena algum, pede ao Admin.
create or replace function public.posso_redefinir_senha(usuario uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select usuario <> auth.uid() and (
    privado.eh_admin()
    or (
      not exists (select 1 from public.perfis p where p.id = usuario and p.eh_admin)
      and exists (select 1 from public.membros_grupo m where m.usuario_id = usuario)
      and not exists (
        select 1 from public.membros_grupo m
        where m.usuario_id = usuario and (m.papel <> 'embaixador' or not privado.coordena(m.grupo_id))
      )
    )
  )
$$;

-- ---------------------------------------------------------------------------
-- 2. Pessoa inativa
-- ---------------------------------------------------------------------------

create function privado.conta_ativa()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.ativo from public.perfis p where p.id = auth.uid()), false)
$$;

revoke all on function privado.conta_ativa() from public;
grant execute on function privado.conta_ativa() to authenticated;

create or replace function privado.eh_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.eh_admin and p.ativo from public.perfis p where p.id = auth.uid()), false)
$$;

create or replace function privado.meus_grupos()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select m.grupo_id from public.membros_grupo m where m.usuario_id = auth.uid() and privado.conta_ativa()
$$;

create or replace function privado.coordena(grupo uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select privado.conta_ativa() and exists (
    select 1 from public.membros_grupo m
    where m.grupo_id = grupo and m.usuario_id = auth.uid() and m.papel = 'coordenador'
  )
$$;

-- Política restritiva: soma às que já existem em cada tabela. Tabela nova precisa da sua.
do $$
declare
  t text;
begin
  for t in
    select c.relname from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'perfis'
  loop
    execute format(
      'create policy so_conta_ativa on public.%I as restrictive for all to authenticated
         using ((select privado.conta_ativa())) with check ((select privado.conta_ativa()))', t);
  end loop;
end;
$$;

-- No perfil, a pessoa inativa ainda lê a própria linha: é assim que o app sabe que deve encerrar a sessão.
create policy so_conta_ativa_ler on public.perfis as restrictive for select to authenticated
  using (id = (select auth.uid()) or (select privado.conta_ativa()));
create policy so_conta_ativa_editar on public.perfis as restrictive for update to authenticated
  using ((select privado.conta_ativa())) with check ((select privado.conta_ativa()));

-- ---------------------------------------------------------------------------
-- 3. Permissões explícitas
-- ---------------------------------------------------------------------------

revoke all on public.formatos_evento, public.programa_itens, public.metas, public.metas_grupos,
  public.sugestoes, public.textos_app from anon, authenticated;

grant select, delete on public.formatos_evento to authenticated;
grant insert (nome, ativo, ordem), update (nome, ativo, ordem) on public.formatos_evento to authenticated;

grant select, delete on public.programa_itens to authenticated;
grant insert (secao, titulo, rotulo, detalhe, ordem), update (titulo, rotulo, detalhe, ordem) on public.programa_itens to authenticated;

grant select, delete on public.metas to authenticated;
grant insert (item_id, titulo, indicador, formato_id, alvo_padrao, ano, ordem, ativo),
  update (item_id, titulo, indicador, formato_id, alvo_padrao, ano, ordem, ativo) on public.metas to authenticated;

-- meta_id e grupo_id no update: o app grava com upsert, que reescreve a chave.
grant select, delete on public.metas_grupos to authenticated;
grant insert (meta_id, grupo_id, alvo, realizado), update (meta_id, grupo_id, alvo, realizado) on public.metas_grupos to authenticated;

grant select, delete on public.sugestoes to authenticated;
grant insert (texto), update (situacao) on public.sugestoes to authenticated;

grant select on public.textos_app to authenticated;
grant update (texto, atualizado_em, atualizado_por) on public.textos_app to authenticated;

-- O Supabase dá tudo para anon e authenticated em cada objeto novo. Daqui em diante, só o que a migração conceder.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Push
-- ---------------------------------------------------------------------------

-- O servidor faz um pedido a este endereço: só aceita os serviços de push dos navegadores
-- (Chrome e Android, Safari, Firefox, Edge).
create or replace function public.salvar_push(endpoint text, p256dh text, auth text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not privado.conta_ativa() then
    raise exception 'Entre no app primeiro.' using errcode = '42501';
  end if;
  if length(endpoint) > 1000 or length(p256dh) > 200 or length(auth) > 100
    or endpoint !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/' then
    raise exception 'Endereço de push inválido.' using errcode = '22023';
  end if;
  insert into public.push_assinaturas (usuario_id, endpoint, p256dh, auth)
  values (auth.uid(), salvar_push.endpoint, salvar_push.p256dh, salvar_push.auth)
  on conflict on constraint push_assinaturas_endpoint_key do update
    set usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth, criado_em = now();
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Endereços
-- ---------------------------------------------------------------------------

alter table public.perfis
  add constraint perfis_foto_do_storage check (
    foto_url is null or foto_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/avatares/[A-Za-z0-9/_.-]+$'),
  add constraint perfis_instagram_dominio check (instagram is null or instagram ~ '^https://([a-z0-9-]+\.)*instagram\.com([/?#]|$)'),
  add constraint perfis_linkedin_dominio check (linkedin is null or linkedin ~ '^https://([a-z0-9-]+\.)*linkedin\.com([/?#]|$)');

alter table public.publicacoes add constraint publicacoes_capa_do_storage check (
  capa_url is null or capa_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/capas/[A-Za-z0-9/_.-]+$');

alter table public.eventos add constraint eventos_imagem_do_storage check (
  imagem_url is null or imagem_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/eventos/[A-Za-z0-9/_.-]+$');
