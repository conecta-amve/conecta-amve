-- Notícias: título, texto e foto de capa.
--
-- Admin publica para todos ou para grupos escolhidos. Coordenador publica só nos grupos que coordena.
-- Quem vê: todos (alcance 'todos') ou os membros dos grupos escolhidos. Autor e Admin sempre veem.
-- Edita e apaga: o autor e o Admin.
-- Capa: bucket público "capas", cada autor grava na própria pasta ({usuario}/...).

create table public.publicacoes (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(btrim(titulo)) between 2 and 140),
  texto text not null default '' check (length(texto) <= 10000),
  capa_url text check (capa_url is null or length(capa_url) <= 500),
  alcance text not null check (alcance in ('todos', 'grupos')),
  criado_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index publicacoes_criado_em_idx on public.publicacoes (criado_em desc);

create table public.publicacoes_grupos (
  publicacao_id uuid not null references public.publicacoes (id) on delete cascade,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  primary key (publicacao_id, grupo_id)
);

create index publicacoes_grupos_grupo_idx on public.publicacoes_grupos (grupo_id);

create trigger publicacoes_atualizado_em before update on public.publicacoes
for each row execute function privado.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------

create function privado.vejo_publicacao(publicacao uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.publicacoes p
    where p.id = publicacao and (
      p.alcance = 'todos'
      or p.criado_por = auth.uid()
      or privado.eh_admin()
      or exists (
        select 1 from public.publicacoes_grupos g
        where g.publicacao_id = p.id and g.grupo_id in (select privado.meus_grupos())
      )
    )
  )
$$;

create function privado.gerencio_publicacao(publicacao uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.publicacoes p
    where p.id = publicacao and (p.criado_por = auth.uid() or privado.eh_admin())
  )
$$;

-- Coordena pelo menos um grupo? (para publicar e enviar capa)
create function privado.coordena_algum()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.membros_grupo m where m.usuario_id = auth.uid() and m.papel = 'coordenador')
$$;

revoke all on function privado.vejo_publicacao(uuid), privado.gerencio_publicacao(uuid), privado.coordena_algum() from public;
grant execute on function privado.vejo_publicacao(uuid), privado.gerencio_publicacao(uuid), privado.coordena_algum() to authenticated;

create function privado.validar_publicacao()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.titulo := btrim(new.titulo);
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.criado_por := auth.uid();
    end if;
  else
    new.criado_por := old.criado_por;
    new.alcance := old.alcance;
  end if;

  if auth.uid() is not null and not privado.eh_admin() then
    if new.alcance <> 'grupos' or not privado.coordena_algum() then
      raise exception 'Só o Admin publica para todos. O coordenador publica no grupo que coordena.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger publicacoes_validar
before insert or update on public.publicacoes
for each row execute function privado.validar_publicacao();

create function privado.validar_publicacao_grupo()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select p.alcance from public.publicacoes p where p.id = new.publicacao_id) <> 'grupos' then
    raise exception 'Esta notícia é para todos.' using errcode = '23514';
  end if;
  if auth.uid() is not null and not privado.eh_admin() and not privado.coordena(new.grupo_id) then
    raise exception 'O coordenador só publica no grupo que coordena.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger publicacoes_grupos_validar
before insert on public.publicacoes_grupos
for each row execute function privado.validar_publicacao_grupo();

-- Publicar com os grupos de uma vez (tudo ou nada), com as permissões de quem chama.
create function public.publicar_noticia(titulo text, texto text, alcance text, capa_url text default null, grupos uuid[] default '{}')
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  novo uuid := gen_random_uuid();
begin
  if alcance = 'grupos' and coalesce(cardinality(grupos), 0) = 0 then
    raise exception 'Escolha pelo menos um grupo.' using errcode = '23514';
  end if;
  insert into public.publicacoes (id, titulo, texto, alcance, capa_url)
  values (novo, titulo, coalesce(texto, ''), alcance, nullif(btrim(capa_url), ''));
  if alcance = 'grupos' then
    insert into public.publicacoes_grupos (publicacao_id, grupo_id) select novo, g from unnest(grupos) as g;
  end if;
  return novo;
end;
$$;

revoke all on function public.publicar_noticia(text, text, text, text, uuid[]) from public, anon;
grant execute on function public.publicar_noticia(text, text, text, text, uuid[]) to authenticated;

revoke all on public.publicacoes, public.publicacoes_grupos from anon, authenticated;
grant select, insert, delete on public.publicacoes to authenticated;
grant update (titulo, texto, capa_url) on public.publicacoes to authenticated;
grant select, insert, delete on public.publicacoes_grupos to authenticated;

alter table public.publicacoes enable row level security;
alter table public.publicacoes_grupos enable row level security;

create policy publicacoes_ler on public.publicacoes for select to authenticated using (privado.vejo_publicacao(id));
create policy publicacoes_criar on public.publicacoes for insert to authenticated
  with check ((select privado.eh_admin()) or (alcance = 'grupos' and (select privado.coordena_algum())));
create policy publicacoes_editar on public.publicacoes for update to authenticated
  using (privado.gerencio_publicacao(id)) with check (privado.gerencio_publicacao(id));
create policy publicacoes_apagar on public.publicacoes for delete to authenticated using (privado.gerencio_publicacao(id));

create policy publicacoes_grupos_ler on public.publicacoes_grupos for select to authenticated
  using (privado.vejo_publicacao(publicacao_id));
create policy publicacoes_grupos_criar on public.publicacoes_grupos for insert to authenticated
  with check (privado.gerencio_publicacao(publicacao_id) and ((select privado.eh_admin()) or privado.coordena(grupo_id)));
create policy publicacoes_grupos_apagar on public.publicacoes_grupos for delete to authenticated
  using (privado.gerencio_publicacao(publicacao_id));

-- Capas no Storage (só existe no Supabase).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('capas', 'capas', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;

    execute $p$
      create policy capas_gravar on storage.objects for insert to authenticated
      with check (
        bucket_id = 'capas'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and ((select privado.eh_admin()) or (select privado.coordena_algum()))
      )
    $p$;
    execute $p$
      create policy capas_apagar on storage.objects for delete to authenticated
      using (bucket_id = 'capas' and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$;
  end if;
end;
$$;
