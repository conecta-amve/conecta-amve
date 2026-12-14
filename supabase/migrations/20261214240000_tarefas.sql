-- Tarefas.
--
-- Quem passa tarefa para quem:
--   Admin: para qualquer pessoa.
--   Coordenador: para quem está nos grupos que ele coordena (e para si).
--   Embaixador: só para si.
-- Quem vê: quem criou, os responsáveis e o Admin.
-- O responsável comenta e marca como concluída (só a própria linha, por função).
-- Quem criou (ou o Admin) edita e apaga.

create table public.tarefas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(btrim(titulo)) between 2 and 140),
  descricao text check (descricao is null or length(descricao) <= 4000),
  prioridade text not null default 'media' check (prioridade in ('baixa', 'media', 'alta')),
  entrega date,
  criado_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index tarefas_criado_por_idx on public.tarefas (criado_por);

create table public.tarefas_responsaveis (
  tarefa_id uuid not null references public.tarefas (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  comentario text check (comentario is null or length(comentario) <= 2000),
  concluida_em timestamptz,
  primary key (tarefa_id, usuario_id)
);

create index tarefas_responsaveis_usuario_idx on public.tarefas_responsaveis (usuario_id);

create trigger tarefas_atualizado_em before update on public.tarefas
for each row execute function privado.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------

create function privado.vejo_tarefa(tarefa uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.tarefas t
    where t.id = tarefa and (
      t.criado_por = auth.uid()
      or privado.eh_admin()
      or exists (select 1 from public.tarefas_responsaveis r where r.tarefa_id = t.id and r.usuario_id = auth.uid())
    )
  )
$$;

create function privado.gerencio_tarefa(tarefa uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.tarefas t where t.id = tarefa and (t.criado_por = auth.uid() or privado.eh_admin()))
$$;

-- Posso passar tarefa para esta pessoa?
create function privado.posso_designar(usuario uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select usuario = auth.uid()
    or privado.eh_admin()
    or exists (
      select 1 from public.membros_grupo ele
      where ele.usuario_id = usuario and privado.coordena(ele.grupo_id)
    )
$$;

revoke all on function privado.vejo_tarefa(uuid), privado.gerencio_tarefa(uuid), privado.posso_designar(uuid) from public;
grant execute on function privado.vejo_tarefa(uuid), privado.gerencio_tarefa(uuid), privado.posso_designar(uuid) to authenticated;

create function privado.validar_tarefa()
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
  end if;
  return new;
end;
$$;

create trigger tarefas_validar
before insert or update on public.tarefas
for each row execute function privado.validar_tarefa();

create function privado.validar_responsavel()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and not privado.posso_designar(new.usuario_id) then
    raise exception 'Você só passa tarefa para quem está no grupo que coordena (ou para si).' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger tarefas_responsaveis_validar
before insert on public.tarefas_responsaveis
for each row execute function privado.validar_responsavel();

-- Criar a tarefa com os responsáveis de uma vez. Sem responsáveis, a tarefa é de quem criou.
create function public.criar_tarefa(
  titulo text,
  prioridade text default 'media',
  entrega date default null,
  descricao text default null,
  responsaveis uuid[] default '{}'
)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  nova uuid := gen_random_uuid();
begin
  insert into public.tarefas (id, titulo, prioridade, entrega, descricao)
  values (nova, titulo, coalesce(prioridade, 'media'), entrega, nullif(btrim(descricao), ''));

  insert into public.tarefas_responsaveis (tarefa_id, usuario_id)
  select nova, r from unnest(case when coalesce(cardinality(responsaveis), 0) = 0 then array[auth.uid()] else responsaveis end) as r;

  return nova;
end;
$$;

-- O responsável comenta e marca como concluída. Só a própria linha.
create function public.atualizar_minha_tarefa(tarefa uuid, concluida boolean, comentario text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.tarefas_responsaveis r
  set concluida_em = case when concluida then coalesce(r.concluida_em, now()) else null end,
      comentario = nullif(btrim(atualizar_minha_tarefa.comentario), '')
  where r.tarefa_id = tarefa and r.usuario_id = auth.uid();
  if not found then
    raise exception 'Tarefa não encontrada.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.criar_tarefa(text, text, date, text, uuid[]), public.atualizar_minha_tarefa(uuid, boolean, text) from public, anon;
grant execute on function public.criar_tarefa(text, text, date, text, uuid[]), public.atualizar_minha_tarefa(uuid, boolean, text) to authenticated;

revoke all on public.tarefas, public.tarefas_responsaveis from anon, authenticated;
grant select, insert, delete on public.tarefas to authenticated;
grant update (titulo, descricao, prioridade, entrega) on public.tarefas to authenticated;
grant select, insert, delete on public.tarefas_responsaveis to authenticated;

alter table public.tarefas enable row level security;
alter table public.tarefas_responsaveis enable row level security;

create policy tarefas_ler on public.tarefas for select to authenticated using (privado.vejo_tarefa(id));
create policy tarefas_criar on public.tarefas for insert to authenticated with check (true);
create policy tarefas_editar on public.tarefas for update to authenticated
  using (privado.gerencio_tarefa(id)) with check (privado.gerencio_tarefa(id));
create policy tarefas_apagar on public.tarefas for delete to authenticated using (privado.gerencio_tarefa(id));

create policy responsaveis_ler on public.tarefas_responsaveis for select to authenticated using (privado.vejo_tarefa(tarefa_id));
create policy responsaveis_criar on public.tarefas_responsaveis for insert to authenticated
  with check (privado.gerencio_tarefa(tarefa_id) and privado.posso_designar(usuario_id));
create policy responsaveis_apagar on public.tarefas_responsaveis for delete to authenticated
  using (privado.gerencio_tarefa(tarefa_id));
