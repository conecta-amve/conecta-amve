-- Agenda e reuniões: eventos, para quem vão e confirmação de presença.
--
-- Reunião não tem tabela própria: é um evento do tipo 'reuniao'. Agenda e Reuniões leem a mesma fonte.
--
-- Quem cria e para quem (alcance):
--   Qualquer pessoa: 'pessoal' (só ela vê).
--   Coordenador: 'grupos', só os grupos que coordena.
--   Admin: 'publico' (aparece em Eventos, não entra na agenda de ninguém até a pessoa dizer que vai),
--          'todos', 'grupos' (quaisquer) ou 'pessoas' (escolhidas).
--   Reunião precisa de público: não existe reunião pessoal.
-- Cada um edita e apaga o que criou; o Admin edita e apaga tudo, menos evento pessoal de outra pessoa.
--
-- Presença: cada um responde a própria (vou, talvez, não vou). Check-in no dia é do Admin
-- ou do coordenador de um grupo para onde o evento foi. As duas coisas passam por funções.

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('reuniao', 'evento', 'lembrete')),
  titulo text not null check (length(btrim(titulo)) between 2 and 120),
  descricao text check (descricao is null or length(descricao) <= 2000),
  inicio timestamptz not null,
  fim timestamptz,
  local text check (local is null or length(local) <= 160),
  link_online text check (link_online is null or (link_online ~* '^https?://' and length(link_online) <= 500)),
  alcance text not null check (alcance in ('pessoal', 'publico', 'todos', 'grupos', 'pessoas')),
  lembrar_1_dia_antes boolean not null default true,
  criado_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (fim is null or fim >= inicio),
  check (not (tipo = 'reuniao' and alcance = 'pessoal'))
);

create index eventos_inicio_idx on public.eventos (inicio);
create index eventos_criado_por_idx on public.eventos (criado_por);

-- Para quem o evento vai: uma linha por grupo (alcance 'grupos') ou por pessoa (alcance 'pessoas').
create table public.eventos_destinos (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references public.eventos (id) on delete cascade,
  grupo_id uuid references public.grupos (id) on delete cascade,
  usuario_id uuid references public.perfis (id) on delete cascade,
  check ((grupo_id is null) <> (usuario_id is null))
);

create unique index eventos_destinos_unico on public.eventos_destinos (evento_id, grupo_id, usuario_id) nulls not distinct;
create index eventos_destinos_grupo_idx on public.eventos_destinos (grupo_id) where grupo_id is not null;
create index eventos_destinos_usuario_idx on public.eventos_destinos (usuario_id) where usuario_id is not null;

create table public.presencas (
  evento_id uuid not null references public.eventos (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  resposta text check (resposta in ('vou', 'talvez', 'nao_vou')),
  respondido_em timestamptz,
  checkin text check (checkin in ('presente', 'ausente', 'justificado')),
  checkin_por uuid references public.perfis (id) on delete set null,
  checkin_em timestamptz,
  primary key (evento_id, usuario_id)
);

create index presencas_usuario_idx on public.presencas (usuario_id);

create trigger eventos_atualizado_em before update on public.eventos
for each row execute function privado.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Funções de acesso
-- ---------------------------------------------------------------------------

-- O evento foi direcionado a mim (grupo meu ou eu na lista)?
create function privado.evento_e_para_mim(evento uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.eventos_destinos d
    where d.evento_id = evento
      and (d.usuario_id = auth.uid() or d.grupo_id in (select privado.meus_grupos()))
  )
$$;

-- Coordeno algum grupo para onde o evento vai?
create function privado.coordena_evento(evento uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.eventos_destinos d
    where d.evento_id = evento and d.grupo_id is not null and privado.coordena(d.grupo_id)
  )
$$;

-- Posso ver este evento?
create function privado.vejo_evento(evento uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.eventos e
    where e.id = evento and (
      e.criado_por = auth.uid()
      or (e.alcance <> 'pessoal' and privado.eh_admin())
      or e.alcance in ('publico', 'todos')
      or (e.alcance in ('grupos', 'pessoas') and privado.evento_e_para_mim(e.id))
    )
  )
$$;

-- Posso editar este evento (e a lista de destinos dele)?
create function privado.gerencio_evento(evento uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.eventos e
    where e.id = evento and (
      e.criado_por = auth.uid()
      or (e.alcance <> 'pessoal' and privado.eh_admin())
    )
  )
$$;

revoke all on function privado.evento_e_para_mim(uuid), privado.coordena_evento(uuid),
  privado.vejo_evento(uuid), privado.gerencio_evento(uuid) from public;
grant execute on function privado.evento_e_para_mim(uuid), privado.coordena_evento(uuid),
  privado.vejo_evento(uuid), privado.gerencio_evento(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Validação (mensagens claras para a tela)
-- ---------------------------------------------------------------------------

create function privado.validar_evento()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.titulo := btrim(new.titulo);
  if tg_op = 'INSERT' then
    -- Pelo painel do banco (sem usuário logado) vale tudo.
    if auth.uid() is not null then
      new.criado_por := auth.uid();
    end if;
  else
    new.criado_por := old.criado_por;
    new.alcance := old.alcance;
  end if;

  if auth.uid() is not null and not privado.eh_admin() then
    if new.alcance in ('publico', 'todos', 'pessoas') then
      raise exception 'Só o Admin cria eventos para todos, públicos ou para pessoas escolhidas.' using errcode = '42501';
    end if;
    if new.alcance = 'grupos' and not exists (
      select 1 from public.membros_grupo m where m.usuario_id = auth.uid() and m.papel = 'coordenador'
    ) then
      raise exception 'Só o coordenador cria eventos para o grupo.' using errcode = '42501';
    end if;
  end if;

  if new.tipo = 'reuniao' and new.alcance = 'pessoal' then
    raise exception 'Reunião precisa ser para um grupo ou para pessoas.' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger eventos_validar
before insert or update on public.eventos
for each row execute function privado.validar_evento();

create function privado.validar_destino()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  alcance_evento text;
begin
  select e.alcance into alcance_evento from public.eventos e where e.id = new.evento_id;

  if new.grupo_id is not null and alcance_evento <> 'grupos' then
    raise exception 'Este evento não é para grupos.' using errcode = '23514';
  end if;
  if new.usuario_id is not null and alcance_evento <> 'pessoas' then
    raise exception 'Este evento não é para pessoas escolhidas.' using errcode = '23514';
  end if;

  if auth.uid() is not null and not privado.eh_admin() then
    if new.usuario_id is not null or not privado.coordena(new.grupo_id) then
      raise exception 'O coordenador só agenda para o grupo que coordena.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create trigger eventos_destinos_validar
before insert on public.eventos_destinos
for each row execute function privado.validar_destino();

-- ---------------------------------------------------------------------------
-- Criar evento com os destinos de uma vez (tudo ou nada). Roda com as permissões de quem chama.
-- ---------------------------------------------------------------------------

create function public.criar_evento(
  tipo text,
  titulo text,
  inicio timestamptz,
  alcance text,
  fim timestamptz default null,
  local text default null,
  link_online text default null,
  descricao text default null,
  grupos uuid[] default '{}',
  pessoas uuid[] default '{}',
  lembrar_1_dia_antes boolean default true
)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  novo uuid;
begin
  if alcance = 'grupos' and coalesce(cardinality(grupos), 0) = 0 then
    raise exception 'Escolha pelo menos um grupo.' using errcode = '23514';
  end if;
  if alcance = 'pessoas' and coalesce(cardinality(pessoas), 0) = 0 then
    raise exception 'Escolha pelo menos uma pessoa.' using errcode = '23514';
  end if;

  -- Id gerado antes: RETURNING passaria pela política de leitura, que ainda não enxerga a linha nova.
  novo := gen_random_uuid();
  insert into public.eventos (id, tipo, titulo, inicio, fim, local, link_online, descricao, alcance, lembrar_1_dia_antes)
  values (novo, tipo, titulo, inicio, fim, nullif(btrim(local), ''), nullif(btrim(link_online), ''),
          nullif(btrim(descricao), ''), alcance, lembrar_1_dia_antes);

  if alcance = 'grupos' then
    insert into public.eventos_destinos (evento_id, grupo_id) select novo, g from unnest(grupos) as g;
  elsif alcance = 'pessoas' then
    insert into public.eventos_destinos (evento_id, usuario_id) select novo, p from unnest(pessoas) as p;
  end if;

  return novo;
end;
$$;

revoke all on function public.criar_evento(text, text, timestamptz, text, timestamptz, text, text, text, uuid[], uuid[], boolean) from public, anon;
grant execute on function public.criar_evento(text, text, timestamptz, text, timestamptz, text, text, text, uuid[], uuid[], boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Presença
-- ---------------------------------------------------------------------------

-- Cada um responde a própria confirmação (ou limpa com null).
create function public.responder_presenca(evento uuid, resposta text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not privado.vejo_evento(evento) then
    raise exception 'Evento não encontrado.' using errcode = '42501';
  end if;
  if exists (select 1 from public.eventos e where e.id = evento and e.alcance = 'pessoal') then
    raise exception 'Compromisso pessoal não tem confirmação.' using errcode = '23514';
  end if;
  if resposta is not null and resposta not in ('vou', 'talvez', 'nao_vou') then
    raise exception 'Resposta inválida.' using errcode = '22023';
  end if;

  insert into public.presencas (evento_id, usuario_id, resposta, respondido_em)
  values (evento, auth.uid(), resposta, now())
  on conflict (evento_id, usuario_id) do update
    set resposta = excluded.resposta, respondido_em = excluded.respondido_em;
end;
$$;

-- Check-in no dia: Admin, ou coordenador de um grupo do evento para membros desse grupo.
create function public.registrar_checkin(evento uuid, usuario uuid, situacao text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if situacao is not null and situacao not in ('presente', 'ausente', 'justificado') then
    raise exception 'Situação inválida.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.eventos e where e.id = evento and e.alcance <> 'pessoal') then
    raise exception 'Evento não encontrado.' using errcode = '42501';
  end if;

  if not privado.eh_admin() and not exists (
    select 1
    from public.eventos_destinos d
    join public.membros_grupo m on m.grupo_id = d.grupo_id
    where d.evento_id = evento and privado.coordena(d.grupo_id) and m.usuario_id = usuario
  ) then
    raise exception 'Só o Admin ou o coordenador do grupo registra o check-in.' using errcode = '42501';
  end if;

  insert into public.presencas (evento_id, usuario_id, checkin, checkin_por, checkin_em)
  values (evento, usuario, situacao, auth.uid(), now())
  on conflict (evento_id, usuario_id) do update
    set checkin = excluded.checkin, checkin_por = excluded.checkin_por, checkin_em = excluded.checkin_em;
end;
$$;

revoke all on function public.responder_presenca(uuid, text), public.registrar_checkin(uuid, uuid, text) from public, anon;
grant execute on function public.responder_presenca(uuid, text), public.registrar_checkin(uuid, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Agenda: eventos que vejo, marcando os que entram na "Minha" agenda.
-- Público só entra na minha quando eu disse que vou. Calculado, nunca gravado.
-- ---------------------------------------------------------------------------

create view public.agenda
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
  p.resposta as minha_resposta
from public.eventos e
left join public.presencas p on p.evento_id = e.id and p.usuario_id = auth.uid();

-- ---------------------------------------------------------------------------
-- Permissões da API
-- ---------------------------------------------------------------------------

revoke all on public.eventos, public.eventos_destinos, public.presencas, public.agenda from anon, authenticated;

grant select, insert, delete on public.eventos to authenticated;
-- Alcance e autor não mudam depois de criado.
grant update (tipo, titulo, descricao, inicio, fim, local, link_online, lembrar_1_dia_antes) on public.eventos to authenticated;
grant select, insert, delete on public.eventos_destinos to authenticated;
-- Presença só por responder_presenca e registrar_checkin.
grant select on public.presencas to authenticated;
grant select on public.agenda to authenticated;

alter table public.eventos enable row level security;
alter table public.eventos_destinos enable row level security;
alter table public.presencas enable row level security;

create policy eventos_ler on public.eventos for select to authenticated using (privado.vejo_evento(id));
create policy eventos_criar on public.eventos for insert to authenticated
  with check (
    alcance = 'pessoal'
    or (select privado.eh_admin())
    or (alcance = 'grupos' and exists (
      select 1 from public.membros_grupo m where m.usuario_id = (select auth.uid()) and m.papel = 'coordenador'
    ))
  );
create policy eventos_editar on public.eventos for update to authenticated
  using (privado.gerencio_evento(id)) with check (privado.gerencio_evento(id));
create policy eventos_apagar on public.eventos for delete to authenticated using (privado.gerencio_evento(id));

create policy destinos_ler on public.eventos_destinos for select to authenticated using (privado.vejo_evento(evento_id));
create policy destinos_criar on public.eventos_destinos for insert to authenticated
  with check (
    privado.gerencio_evento(evento_id)
    and ((select privado.eh_admin()) or (usuario_id is null and privado.coordena(grupo_id)))
  );
create policy destinos_apagar on public.eventos_destinos for delete to authenticated
  using (privado.gerencio_evento(evento_id));

-- Presença: a própria; Admin; coordenador de um grupo do evento; quem criou o evento.
create policy presencas_ler on public.presencas for select to authenticated
  using (
    usuario_id = (select auth.uid())
    or (select privado.eh_admin())
    or privado.coordena_evento(evento_id)
    or exists (select 1 from public.eventos e where e.id = evento_id and e.criado_por = (select auth.uid()))
  );
