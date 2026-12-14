-- Categorias de evento e pessoa ativa/inativa.
--
-- Categoria: etiqueta do evento (Conecta AMVE, CIB, Ecossistema). Um evento pode ter mais de uma.
-- Ativo: pessoa inativa não entra no app (o servidor bloqueia a conta no Auth), mas o histórico fica.
-- Só o Admin ativa ou inativa, e nunca a si mesmo.

-- ---------------------------------------------------------------------------
-- Categorias
-- ---------------------------------------------------------------------------

alter table public.eventos
  add column categorias text[] not null default '{}'
  check (categorias <@ array['conecta_amve', 'cib', 'ecossistema']::text[]);

grant update (categorias) on public.eventos to authenticated;

drop function public.criar_evento(text, text, timestamptz, text, timestamptz, text, text, text, uuid[], uuid[], boolean);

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
  lembrar_1_dia_antes boolean default true,
  categorias text[] default '{}'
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
  insert into public.eventos (id, tipo, titulo, inicio, fim, local, link_online, descricao, alcance, lembrar_1_dia_antes, categorias)
  values (novo, tipo, titulo, inicio, fim, nullif(btrim(local), ''), nullif(btrim(link_online), ''),
          nullif(btrim(descricao), ''), alcance, lembrar_1_dia_antes, coalesce(categorias, '{}'));

  if alcance = 'grupos' then
    insert into public.eventos_destinos (evento_id, grupo_id) select novo, g from unnest(grupos) as g;
  elsif alcance = 'pessoas' then
    insert into public.eventos_destinos (evento_id, usuario_id) select novo, p from unnest(pessoas) as p;
  end if;

  return novo;
end;
$$;

revoke all on function public.criar_evento(text, text, timestamptz, text, timestamptz, text, text, text, uuid[], uuid[], boolean, text[]) from public, anon;
grant execute on function public.criar_evento(text, text, timestamptz, text, timestamptz, text, text, text, uuid[], uuid[], boolean, text[]) to authenticated;

-- A view ganha as categorias e se a pessoa pode editar o evento (para mostrar o botão).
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
  e.lembrar_1_dia_antes
from public.eventos e
left join public.presencas p on p.evento_id = e.id and p.usuario_id = auth.uid();

-- ---------------------------------------------------------------------------
-- Pessoa ativa ou inativa
-- ---------------------------------------------------------------------------

alter table public.perfis add column ativo boolean not null default true;
-- Sem grant de update: muda só por definir_ativo.

create function public.definir_ativo(usuario uuid, valor boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then
    raise exception 'Só o Admin ativa ou inativa pessoas.' using errcode = '42501';
  end if;
  if usuario = auth.uid() then
    raise exception 'Você não pode inativar a si mesmo.' using errcode = '42501';
  end if;
  update public.perfis set ativo = valor where id = usuario;
end;
$$;

revoke all on function public.definir_ativo(uuid, boolean) from public, anon;
grant execute on function public.definir_ativo(uuid, boolean) to authenticated;
