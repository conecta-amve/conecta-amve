-- Alertas e notificações push.
--
-- O que gera alerta (o banco decide, por gatilho, sem depender do app):
--   Tarefa nova para a pessoa (quem criou para si mesmo não recebe).
--   Mensagem nova numa conversa da pessoa (um alerta por conversa, renovado a cada mensagem).
--   Reunião nova para um grupo da pessoa, para ela ou para todos.
-- Quem dispara não recebe o próprio alerta. Pessoa inativa não recebe.
-- O alerta some (lido_em) quando a pessoa abre o que ele aponta.
-- O push sai do servidor do app, que lê os alertas com push pendente (push_enviado_em nulo).

create table public.alertas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  tipo text not null check (tipo in ('tarefa', 'mensagem', 'reuniao')),
  ref_id uuid not null,
  titulo text not null,
  texto text,
  link text not null,
  criado_em timestamptz not null default now(),
  lido_em timestamptz,
  push_enviado_em timestamptz
);

create unique index alertas_unico on public.alertas (usuario_id, tipo, ref_id);
create index alertas_usuario_idx on public.alertas (usuario_id, criado_em desc);
create index alertas_push_idx on public.alertas (criado_em) where push_enviado_em is null;

create table public.push_assinaturas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);

create index push_assinaturas_usuario_idx on public.push_assinaturas (usuario_id);

-- ---------------------------------------------------------------------------
-- Gravar alertas (só por gatilho, nunca direto pelo app)
-- ---------------------------------------------------------------------------

create function privado.alertar(pessoas uuid[], tipo text, ref uuid, titulo text, texto text, link text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.alertas (usuario_id, tipo, ref_id, titulo, texto, link)
  select p.id, tipo, ref, titulo, left(texto, 200), link
  from public.perfis p
  where p.id = any (pessoas)
    and p.ativo
    and p.id is distinct from auth.uid()
  on conflict (usuario_id, tipo, ref_id) do update
    set titulo = excluded.titulo,
        texto = excluded.texto,
        criado_em = now(),
        lido_em = null,
        push_enviado_em = null;
$$;

revoke all on function privado.alertar(uuid[], text, uuid, text, text, text) from public, anon, authenticated;

-- Tarefa nova
create function privado.alerta_tarefa()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  t public.tarefas;
begin
  select * into t from public.tarefas where id = new.tarefa_id;
  if t.criado_por is distinct from new.usuario_id then
    perform privado.alertar(array[new.usuario_id], 'tarefa', t.id, 'Nova tarefa: ' || t.titulo, t.descricao, '/tarefas');
  end if;
  return null;
end;
$$;

create trigger tarefas_responsaveis_alerta after insert on public.tarefas_responsaveis
for each row execute function privado.alerta_tarefa();

-- Mensagem nova
create function privado.alerta_mensagem()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  c public.conversas;
  autor text;
  pessoas uuid[];
  titulo text;
begin
  select * into c from public.conversas where id = new.conversa_id;
  select coalesce(nullif(btrim(nome), ''), 'Alguém') into autor from public.perfis where id = new.autor_id;

  if c.tipo = 'grupo' then
    select array_agg(m.usuario_id) into pessoas from public.membros_grupo m where m.grupo_id = c.grupo_id;
    select 'Grupo ' || g.nome || ': ' || coalesce(autor, 'Alguém') into titulo from public.grupos g where g.id = c.grupo_id;
  else
    select array_agg(cp.usuario_id) into pessoas from public.conversa_participantes cp where cp.conversa_id = c.id;
    titulo := 'Mensagem de ' || coalesce(autor, 'Alguém');
  end if;

  perform privado.alertar(coalesce(pessoas, '{}'), 'mensagem', c.id, titulo, new.texto, '/mensagens/' || c.id);
  return null;
end;
$$;

create trigger mensagens_alerta after insert on public.mensagens
for each row execute function privado.alerta_mensagem();

-- Abriu a conversa (marcar_lida): o alerta dela some.
create function privado.alerta_conversa_lida()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.alertas set lido_em = now()
  where usuario_id = new.usuario_id and tipo = 'mensagem' and ref_id = new.conversa_id and lido_em is null;
  return null;
end;
$$;

create trigger leituras_alerta after insert or update on public.leituras
for each row execute function privado.alerta_conversa_lida();

-- Reunião nova: para todos (na criação do evento) ou para grupos e pessoas (nos destinos).
create function privado.texto_reuniao(e public.eventos)
returns text
language sql stable set search_path = ''
as $$
  select to_char(e.inicio at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24"h"MI') || coalesce(', ' || e.local, '');
$$;

create function privado.alerta_reuniao_todos()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.tipo = 'reuniao' and new.alcance = 'todos' then
    perform privado.alertar(
      (select array_agg(id) from public.perfis),
      'reuniao', new.id, 'Nova reunião: ' || new.titulo, privado.texto_reuniao(new), '/agenda?filtro=todos'
    );
  end if;
  return null;
end;
$$;

create trigger eventos_alerta after insert on public.eventos
for each row execute function privado.alerta_reuniao_todos();

create function privado.alerta_reuniao_destino()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  e public.eventos;
  pessoas uuid[];
begin
  select * into e from public.eventos where id = new.evento_id;
  if e.tipo <> 'reuniao' then
    return null;
  end if;
  if new.grupo_id is not null then
    select array_agg(usuario_id) into pessoas from public.membros_grupo where grupo_id = new.grupo_id;
  else
    pessoas := array[new.usuario_id];
  end if;
  perform privado.alertar(coalesce(pessoas, '{}'), 'reuniao', e.id, 'Nova reunião: ' || e.titulo, privado.texto_reuniao(e), '/agenda');
  return null;
end;
$$;

create trigger eventos_destinos_alerta after insert on public.eventos_destinos
for each row execute function privado.alerta_reuniao_destino();

-- ---------------------------------------------------------------------------
-- Assinatura de push do aparelho
-- ---------------------------------------------------------------------------

-- O mesmo aparelho pode trocar de pessoa (sair e entrar com outra conta): a assinatura passa a ser de quem chamou.
create function public.salvar_push(endpoint text, p256dh text, auth text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Entre no app primeiro.' using errcode = '42501';
  end if;
  if endpoint !~ '^https://' then
    raise exception 'Endereço de push inválido.' using errcode = '22023';
  end if;
  insert into public.push_assinaturas (usuario_id, endpoint, p256dh, auth)
  values (auth.uid(), salvar_push.endpoint, salvar_push.p256dh, salvar_push.auth)
  on conflict on constraint push_assinaturas_endpoint_key do update
    set usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth, criado_em = now();
end;
$$;

revoke all on function public.salvar_push(text, text, text) from public, anon;
grant execute on function public.salvar_push(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------

revoke all on public.alertas, public.push_assinaturas from anon, authenticated;
grant select, delete on public.alertas to authenticated;
grant update (lido_em) on public.alertas to authenticated;
grant select, delete on public.push_assinaturas to authenticated;

alter table public.alertas enable row level security;
alter table public.push_assinaturas enable row level security;

create policy alertas_meus on public.alertas for select to authenticated using (usuario_id = (select auth.uid()));
create policy alertas_marcar on public.alertas for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy alertas_apagar on public.alertas for delete to authenticated using (usuario_id = (select auth.uid()));
create policy push_minhas on public.push_assinaturas for select to authenticated using (usuario_id = (select auth.uid()));
create policy push_apagar on public.push_assinaturas for delete to authenticated using (usuario_id = (select auth.uid()));

-- Tempo real: a bolinha do Alerta acende sem recarregar.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.alertas;
  end if;
end;
$$;
