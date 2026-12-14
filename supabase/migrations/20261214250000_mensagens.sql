-- Mensagens: conversa direta entre duas pessoas e uma conversa fixa por grupo.
--
-- Direta: só as duas pessoas leem e escrevem. O Admin não lê conversa direta de ninguém.
-- Grupo: nasce junto com o grupo. Quem está no grupo lê e escreve; saiu do grupo, perdeu o acesso.
-- Não lidas: calculado a partir de "lido até" de cada pessoa, nunca gravado.

create table public.conversas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('direta', 'grupo')),
  grupo_id uuid unique references public.grupos (id) on delete cascade,
  criado_em timestamptz not null default now(),
  check ((tipo = 'grupo') = (grupo_id is not null))
);

-- Só para conversa direta: as duas pessoas.
create table public.conversa_participantes (
  conversa_id uuid not null references public.conversas (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  primary key (conversa_id, usuario_id)
);

create index conversa_participantes_usuario_idx on public.conversa_participantes (usuario_id);

create table public.mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.conversas (id) on delete cascade,
  autor_id uuid references public.perfis (id) on delete set null,
  texto text not null check (length(btrim(texto)) between 1 and 4000),
  criado_em timestamptz not null default now()
);

create index mensagens_conversa_idx on public.mensagens (conversa_id, criado_em desc);

-- Até quando cada pessoa leu cada conversa.
create table public.leituras (
  conversa_id uuid not null references public.conversas (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  lido_em timestamptz not null default now(),
  primary key (conversa_id, usuario_id)
);

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------

create function privado.participo(conversa uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversas c
    where c.id = conversa and (
      (c.tipo = 'grupo' and c.grupo_id in (select privado.meus_grupos()))
      or (c.tipo = 'direta' and exists (
        select 1 from public.conversa_participantes p where p.conversa_id = c.id and p.usuario_id = auth.uid()
      ))
    )
  )
$$;

revoke all on function privado.participo(uuid) from public;
grant execute on function privado.participo(uuid) to authenticated;

-- Conversa do grupo nasce com o grupo.
create function privado.criar_conversa_do_grupo()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.conversas (tipo, grupo_id) values ('grupo', new.id) on conflict (grupo_id) do nothing;
  return new;
end;
$$;

create trigger grupos_conversa after insert on public.grupos
for each row execute function privado.criar_conversa_do_grupo();

insert into public.conversas (tipo, grupo_id) select 'grupo', g.id from public.grupos g on conflict (grupo_id) do nothing;

-- Autor é sempre quem está logado.
create function privado.carimbar_autor()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.autor_id := auth.uid();
  end if;
  new.criado_em := now();
  return new;
end;
$$;

create trigger mensagens_autor before insert on public.mensagens
for each row execute function privado.carimbar_autor();

-- Abre (ou acha) a conversa direta com outra pessoa.
create function public.abrir_conversa(outro uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  achada uuid;
begin
  if auth.uid() is null or outro = auth.uid() then
    raise exception 'Escolha outra pessoa.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.perfis p where p.id = outro and p.ativo) then
    raise exception 'Pessoa não encontrada.' using errcode = '42501';
  end if;

  select c.id into achada
  from public.conversas c
  join public.conversa_participantes a on a.conversa_id = c.id and a.usuario_id = auth.uid()
  join public.conversa_participantes b on b.conversa_id = c.id and b.usuario_id = outro
  where c.tipo = 'direta'
  limit 1;

  if achada is null then
    insert into public.conversas (tipo) values ('direta') returning id into achada;
    insert into public.conversa_participantes (conversa_id, usuario_id) values (achada, auth.uid()), (achada, outro);
  end if;
  return achada;
end;
$$;

-- Marca a conversa como lida até agora.
create function public.marcar_lida(conversa uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not privado.participo(conversa) then
    return;
  end if;
  insert into public.leituras (conversa_id, usuario_id, lido_em) values (conversa, auth.uid(), now())
  on conflict (conversa_id, usuario_id) do update set lido_em = excluded.lido_em;
end;
$$;

revoke all on function public.abrir_conversa(uuid), public.marcar_lida(uuid) from public, anon;
grant execute on function public.abrir_conversa(uuid), public.marcar_lida(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Minhas conversas, com título, última mensagem e não lidas (calculado).
-- ---------------------------------------------------------------------------

create view public.minhas_conversas
with (security_invoker = true)
as
select
  c.id,
  c.tipo,
  c.grupo_id,
  case when c.tipo = 'grupo' then g.nome else outro.nome end as titulo,
  case when c.tipo = 'direta' then outro.id end as outro_id,
  case when c.tipo = 'direta' then outro.foto_url end as foto_url,
  ultima.texto as ultima_texto,
  ultima.criado_em as ultima_em,
  (
    select count(*)::int from public.mensagens m
    where m.conversa_id = c.id
      and m.autor_id is distinct from auth.uid()
      and m.criado_em > coalesce(l.lido_em, '-infinity')
  ) as nao_lidas
from public.conversas c
left join public.grupos g on g.id = c.grupo_id
left join lateral (
  select p.id, p.nome, p.foto_url
  from public.conversa_participantes cp
  join public.perfis p on p.id = cp.usuario_id
  where cp.conversa_id = c.id and cp.usuario_id <> auth.uid()
  limit 1
) outro on true
left join lateral (
  select m.texto, m.criado_em from public.mensagens m where m.conversa_id = c.id order by m.criado_em desc limit 1
) ultima on true
left join public.leituras l on l.conversa_id = c.id and l.usuario_id = auth.uid()
where (c.tipo = 'direta' or g.ativo);

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------

revoke all on public.conversas, public.conversa_participantes, public.mensagens, public.leituras, public.minhas_conversas from anon, authenticated;
grant select on public.conversas, public.conversa_participantes, public.leituras, public.minhas_conversas to authenticated;
grant select, insert on public.mensagens to authenticated;
grant delete on public.mensagens to authenticated;

alter table public.conversas enable row level security;
alter table public.conversa_participantes enable row level security;
alter table public.mensagens enable row level security;
alter table public.leituras enable row level security;

create policy conversas_ler on public.conversas for select to authenticated using (privado.participo(id));
create policy participantes_ler on public.conversa_participantes for select to authenticated using (privado.participo(conversa_id));
create policy mensagens_ler on public.mensagens for select to authenticated using (privado.participo(conversa_id));
create policy mensagens_enviar on public.mensagens for insert to authenticated
  with check (privado.participo(conversa_id) and autor_id = (select auth.uid()));
create policy mensagens_apagar on public.mensagens for delete to authenticated using (autor_id = (select auth.uid()));
create policy leituras_ler on public.leituras for select to authenticated using (usuario_id = (select auth.uid()));

-- Tempo real para mensagens novas (só existe no Supabase). A RLS vale também no tempo real.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.mensagens;
  end if;
end;
$$;
