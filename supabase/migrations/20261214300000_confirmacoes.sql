-- Confirmações e check-in de um evento, para quem organiza.
--
-- Quem vê a lista: o Admin e quem criou o evento veem todos os convidados; o coordenador
-- vê os membros dos grupos dele para onde o evento foi (ou todos do grupo, se o evento é para todos).
-- Os demais não veem nada. Check-in segue registrar_checkin: Admin, ou coordenador de grupo de destino.
-- Convidados (calculado, nunca gravado):
--   'todos': pessoas ativas; 'grupos': membros dos grupos; 'pessoas': as escolhidas;
--   'publico': só quem respondeu. Quem respondeu entra sempre, mesmo fora da lista.
-- Cobrar resposta: renova o alerta do evento para quem ainda não respondeu (o push sai pelo app).

create function privado.convidados_que_vejo(evento uuid)
returns table (usuario_id uuid)
language sql stable security definer set search_path = ''
as $$
  with e as (
    select ev.* from public.eventos ev where ev.id = evento and ev.alcance <> 'pessoal'
  ),
  tudo as (
    select exists (select 1 from e where privado.eh_admin() or e.criado_por = auth.uid()) as ok
  ),
  convidados as (
    select p.id as usuario_id from public.perfis p, e where e.alcance = 'todos' and p.ativo
    union
    select m.usuario_id from public.membros_grupo m
      join public.eventos_destinos d on d.grupo_id = m.grupo_id and d.evento_id = evento
      join public.perfis p on p.id = m.usuario_id and p.ativo
    union
    select d.usuario_id from public.eventos_destinos d
      join public.perfis p on p.id = d.usuario_id and p.ativo
      where d.evento_id = evento and d.usuario_id is not null
    union
    select pr.usuario_id from public.presencas pr
      where pr.evento_id = evento and (pr.resposta is not null or pr.checkin is not null)
  )
  select c.usuario_id from convidados c, tudo, e
  where tudo.ok
     or exists (
       select 1 from public.membros_grupo m
       where m.usuario_id = c.usuario_id and privado.coordena(m.grupo_id)
         and (e.alcance = 'todos' or exists (
           select 1 from public.eventos_destinos d where d.evento_id = evento and d.grupo_id = m.grupo_id
         ))
     );
$$;

revoke all on function privado.convidados_que_vejo(uuid) from public;
grant execute on function privado.convidados_que_vejo(uuid) to authenticated;

create function public.confirmacoes(evento uuid)
returns table (
  usuario_id uuid,
  nome text,
  foto_url text,
  resposta text,
  respondido_em timestamptz,
  checkin text,
  posso_checkin boolean
)
language sql stable security definer set search_path = ''
as $$
  select
    c.usuario_id, p.nome, p.foto_url, pr.resposta, pr.respondido_em, pr.checkin,
    privado.eh_admin() or exists (
      select 1 from public.eventos_destinos d
      join public.membros_grupo m on m.grupo_id = d.grupo_id
      where d.evento_id = evento and privado.coordena(d.grupo_id) and m.usuario_id = c.usuario_id
    ) as posso_checkin
  from privado.convidados_que_vejo(evento) c
  join public.perfis p on p.id = c.usuario_id
  left join public.presencas pr on pr.evento_id = evento and pr.usuario_id = c.usuario_id
  order by p.nome;
$$;

create function public.cobrar_resposta(evento uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  e public.eventos;
  pessoas uuid[];
begin
  select * into e from public.eventos where id = evento;
  if e.id is null or e.alcance in ('pessoal', 'publico') or e.tipo = 'lembrete' then
    raise exception 'Este evento não tem lista de convidados.' using errcode = '23514';
  end if;

  select array_agg(c.usuario_id) into pessoas
  from privado.convidados_que_vejo(evento) c
  left join public.presencas pr on pr.evento_id = evento and pr.usuario_id = c.usuario_id
  where pr.resposta is null;

  if pessoas is null then
    if not exists (select 1 from privado.convidados_que_vejo(evento)) then
      raise exception 'Só quem organiza o evento cobra resposta.' using errcode = '42501';
    end if;
    return 0;
  end if;

  perform privado.alertar(pessoas, 'reuniao', e.id, 'Confirme sua presença: ' || e.titulo, privado.texto_reuniao(e), '/agenda/' || e.id);
  return cardinality(array_remove(pessoas, auth.uid()));
end;
$$;

revoke all on function public.confirmacoes(uuid), public.cobrar_resposta(uuid) from public, anon;
grant execute on function public.confirmacoes(uuid), public.cobrar_resposta(uuid) to authenticated;
