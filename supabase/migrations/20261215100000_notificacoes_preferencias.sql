-- Notificações: cada pessoa escolhe quais tipos de alerta viram push no celular.
--
-- Desligar um tipo não apaga nada: o alerta continua no sininho, só não sai o push.
-- Sem linha na tabela = tudo ligado. Só a própria pessoa lê e muda as suas escolhas.
-- Também passa a existir alerta de "Evento" novo (antes só reunião gerava alerta).

create table public.preferencias_notificacao (
  usuario_id uuid primary key references public.perfis (id) on delete cascade,
  mensagem boolean not null default true,
  reuniao boolean not null default true,
  evento boolean not null default true,
  tarefa boolean not null default true,
  atualizado_em timestamptz not null default now()
);

alter table public.preferencias_notificacao enable row level security;
revoke all on public.preferencias_notificacao from anon, authenticated;
grant select on public.preferencias_notificacao to authenticated;
create policy preferencias_ler on public.preferencias_notificacao for select to authenticated
  using (usuario_id = (select auth.uid()));

create function public.salvar_preferencias_notificacao(mensagem boolean, reuniao boolean, evento boolean, tarefa boolean)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.preferencias_notificacao as p (usuario_id, mensagem, reuniao, evento, tarefa)
  values (auth.uid(), mensagem, reuniao, evento, tarefa)
  on conflict (usuario_id) do update
    set mensagem = excluded.mensagem, reuniao = excluded.reuniao, evento = excluded.evento,
        tarefa = excluded.tarefa, atualizado_em = now();
$$;

revoke all on function public.salvar_preferencias_notificacao(boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.salvar_preferencias_notificacao(boolean, boolean, boolean, boolean) to authenticated;

-- A pessoa quer push deste tipo? Sem escolha gravada, quer.
create function privado.quer_push(usuario uuid, tipo_alerta text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case tipo_alerta
      when 'mensagem' then p.mensagem
      when 'reuniao' then p.reuniao
      when 'evento' then p.evento
      when 'tarefa' then p.tarefa
    end
    from public.preferencias_notificacao p where p.usuario_id = usuario
  ), true);
$$;

revoke all on function privado.quer_push(uuid, text) from public;

alter table public.alertas drop constraint alertas_tipo_check;
alter table public.alertas add constraint alertas_tipo_check check (tipo in ('tarefa', 'mensagem', 'reuniao', 'evento'));

-- Push desligado para o tipo: o alerta nasce já marcado como "push enviado", e o app não manda.
create or replace function privado.alertar(pessoas uuid[], tipo text, ref uuid, titulo text, texto text, link text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.alertas (usuario_id, tipo, ref_id, titulo, texto, link, push_enviado_em)
  select p.id, tipo, ref, titulo, left(texto, 200), link,
         case when privado.quer_push(p.id, tipo) then null else now() end
  from public.perfis p
  where p.id = any (pessoas)
    and p.ativo
    and p.id is distinct from auth.uid()
  on conflict (usuario_id, tipo, ref_id) do update
    set titulo = excluded.titulo,
        texto = excluded.texto,
        criado_em = now(),
        lido_em = null,
        push_enviado_em = excluded.push_enviado_em;
$$;

-- Reunião ou evento novo: para todos (na criação) ou para grupos e pessoas (nos destinos).
create or replace function privado.alerta_reuniao_todos()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.tipo in ('reuniao', 'evento') and new.alcance = 'todos' then
    perform privado.alertar(
      (select array_agg(id) from public.perfis),
      new.tipo, new.id,
      case new.tipo when 'reuniao' then 'Nova reunião: ' else 'Novo evento: ' end || new.titulo,
      privado.texto_reuniao(new), '/agenda/' || new.id
    );
  end if;
  return null;
end;
$$;

create or replace function privado.alerta_reuniao_destino()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  e public.eventos;
  pessoas uuid[];
begin
  select * into e from public.eventos where id = new.evento_id;
  if e.tipo not in ('reuniao', 'evento') then
    return null;
  end if;
  if new.grupo_id is not null then
    select array_agg(usuario_id) into pessoas from public.membros_grupo where grupo_id = new.grupo_id;
  else
    pessoas := array[new.usuario_id];
  end if;
  perform privado.alertar(
    coalesce(pessoas, '{}'), e.tipo, e.id,
    case e.tipo when 'reuniao' then 'Nova reunião: ' else 'Novo evento: ' end || e.titulo,
    privado.texto_reuniao(e), '/agenda/' || e.id
  );
  return null;
end;
$$;

-- Cobrar resposta usa o tipo do próprio evento (reunião ou evento).
create or replace function public.cobrar_resposta(evento uuid)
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

  perform privado.alertar(pessoas, e.tipo, e.id, 'Confirme sua presença: ' || e.titulo, privado.texto_reuniao(e), '/agenda/' || e.id);
  return cardinality(array_remove(pessoas, auth.uid()));
end;
$$;
