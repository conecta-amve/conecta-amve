-- Números do novo layout (Reuniões e linha do tempo). Calculados na hora, nunca gravados.

-- Resumo de um grupo: reuniões no ano, quantas já aconteceram e a presença média (check-in).
-- Só para quem é do grupo e para o Admin. Devolve só números, nunca quem faltou.
create function public.resumo_grupo(grupo uuid)
returns table (reunioes_ano int, reunioes_feitas int, presenca_media int)
language plpgsql stable security definer set search_path = ''
as $$
declare
  ano int := extract(year from now() at time zone 'America/Sao_Paulo');
begin
  if not privado.eh_admin() and grupo not in (select privado.meus_grupos()) then
    raise exception 'Só quem é do grupo vê o resumo.' using errcode = '42501';
  end if;

  return query
  with reunioes as (
    select distinct e.id, e.inicio
    from public.eventos e
    join public.eventos_destinos d on d.evento_id = e.id and d.grupo_id = grupo
    where e.tipo = 'reuniao' and extract(year from e.inicio at time zone 'America/Sao_Paulo') = ano
  ),
  checkins as (
    select p.checkin
    from public.presencas p
    join reunioes r on r.id = p.evento_id
    where r.inicio < now() and p.checkin is not null
  )
  select
    (select count(*) from reunioes)::int,
    (select count(*) from reunioes r where r.inicio < now())::int,
    (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where checkin = 'presente') / count(*)) end from checkins)::int;
end;
$$;

-- Quantos responderam Vou, Talvez e Não vou. Para quem vê o evento; só contagem, sem nomes.
create function public.resumo_respostas(evento uuid)
returns table (vou int, talvez int, nao_vou int)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not privado.vejo_evento(evento) then
    raise exception 'Evento não encontrado.' using errcode = '42501';
  end if;

  return query
  select
    (count(*) filter (where p.resposta = 'vou'))::int,
    (count(*) filter (where p.resposta = 'talvez'))::int,
    (count(*) filter (where p.resposta = 'nao_vou'))::int
  from public.presencas p
  where p.evento_id = evento;
end;
$$;

revoke all on function public.resumo_grupo(uuid), public.resumo_respostas(uuid) from public, anon;
grant execute on function public.resumo_grupo(uuid), public.resumo_respostas(uuid) to authenticated;
