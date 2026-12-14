-- Base do app: pessoas, grupos, papéis por grupo e convites.
--
-- Papéis:
--   Admin: global (perfis.eh_admin). Cria grupos, convida qualquer papel.
--   Coordenador: um por grupo (membros_grupo.papel). Convida e remove embaixadores do seu grupo.
--   Embaixador: pode estar em vários grupos.
-- O papel é por grupo: coordenador de um grupo pode ser só embaixador em outro.
--
-- Cadastro fechado: só entra quem tem convite. A conta nasce no primeiro login
-- (código por e-mail) e o gatilho em auth.users recusa e-mail sem convite pendente.

create schema if not exists privado;
grant usage on schema privado to authenticated;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '' check (length(nome) <= 80),
  foto_url text check (foto_url is null or length(foto_url) <= 500),
  cidade text check (cidade is null or length(cidade) <= 80),
  empresa text check (empresa is null or length(empresa) <= 120),
  bio text check (bio is null or length(bio) <= 500),
  eh_admin boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Contato fica separado: só vê quem divide grupo com a pessoa (e o Admin).
create table public.perfis_contato (
  usuario_id uuid primary key references public.perfis (id) on delete cascade,
  email text not null check (length(email) <= 254),
  telefone text check (telefone is null or length(telefone) <= 30),
  atualizado_em timestamptz not null default now()
);

create table public.grupos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(nome) between 2 and 80),
  cidade text check (cidade is null or length(cidade) <= 80),
  descricao text check (descricao is null or length(descricao) <= 1000),
  foto_url text check (foto_url is null or length(foto_url) <= 500),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (nome)
);

create table public.membros_grupo (
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  papel text not null check (papel in ('coordenador', 'embaixador')),
  entrou_em timestamptz not null default now(),
  primary key (grupo_id, usuario_id)
);

create index membros_grupo_usuario_idx on public.membros_grupo (usuario_id);
-- Um coordenador por grupo, travado no banco.
create unique index membros_grupo_um_coordenador on public.membros_grupo (grupo_id) where papel = 'coordenador';

create table public.convites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email)) and email like '%_@_%' and length(email) <= 254),
  nome text check (nome is null or length(nome) <= 80),
  papel text not null check (papel in ('admin', 'coordenador', 'embaixador')),
  grupo_id uuid references public.grupos (id) on delete cascade,
  convidado_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  aceito_em timestamptz,
  aceito_por uuid references public.perfis (id) on delete set null,
  -- Convite de Admin não tem grupo; os outros têm.
  check ((papel = 'admin') = (grupo_id is null))
);

create unique index convites_pendente_unico on public.convites (email, grupo_id) nulls not distinct where aceito_em is null;
create index convites_email_idx on public.convites (email) where aceito_em is null;

-- ---------------------------------------------------------------------------
-- Funções de acesso (usadas pela RLS). Security definer para não cair em recursão.
-- ---------------------------------------------------------------------------

create function privado.eh_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.eh_admin from public.perfis p where p.id = auth.uid()), false)
$$;

create function privado.meus_grupos()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select m.grupo_id from public.membros_grupo m where m.usuario_id = auth.uid()
$$;

create function privado.coordena(grupo uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.membros_grupo m
    where m.grupo_id = grupo and m.usuario_id = auth.uid() and m.papel = 'coordenador'
  )
$$;

create function privado.divide_grupo(outro uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.membros_grupo eu
    join public.membros_grupo ele on ele.grupo_id = eu.grupo_id
    where eu.usuario_id = auth.uid() and ele.usuario_id = outro
  )
$$;

revoke all on function privado.eh_admin(), privado.meus_grupos(), privado.coordena(uuid), privado.divide_grupo(uuid) from public;
grant execute on function privado.eh_admin(), privado.meus_grupos(), privado.coordena(uuid), privado.divide_grupo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Convites: validação e aplicação
-- ---------------------------------------------------------------------------

-- Aplica um convite a um usuário que já existe (perfil criado).
create function privado.aplicar_convite(c public.convites, usuario uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if c.papel = 'admin' then
    update public.perfis set eh_admin = true where id = usuario;
  else
    insert into public.membros_grupo (grupo_id, usuario_id, papel)
    values (c.grupo_id, usuario, c.papel)
    on conflict (grupo_id, usuario_id) do update
      -- Convite de coordenador promove quem já era embaixador; o contrário não rebaixa.
      set papel = case when excluded.papel = 'coordenador' then 'coordenador' else public.membros_grupo.papel end;
  end if;

  update public.convites set aceito_em = now(), aceito_por = usuario where id = c.id;
end;
$$;

revoke all on function privado.aplicar_convite(public.convites, uuid) from public;

-- Antes de gravar: quem convida pode convidar para este papel e grupo?
create function privado.validar_convite()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.email := lower(btrim(new.email));

  -- Pelo painel do banco (sem usuário logado) vale tudo: é assim que nasce o primeiro Admin.
  if auth.uid() is not null then
    new.convidado_por := auth.uid();
    if not privado.eh_admin() then
      if new.papel <> 'embaixador' or not privado.coordena(new.grupo_id) then
        raise exception 'Só o Admin convida coordenadores e Admins. O coordenador convida embaixadores do seu grupo.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  if new.papel = 'coordenador' and (
    exists (select 1 from public.membros_grupo m where m.grupo_id = new.grupo_id and m.papel = 'coordenador')
    or exists (select 1 from public.convites c where c.grupo_id = new.grupo_id and c.papel = 'coordenador' and c.aceito_em is null)
  ) then
    raise exception 'Este grupo já tem coordenador (ou um convite de coordenador pendente).' using errcode = '23505';
  end if;

  return new;
end;
$$;

create trigger convites_validar
before insert on public.convites
for each row execute function privado.validar_convite();

-- Depois de gravar: se a pessoa já tem conta, o convite vale na hora.
create function privado.convite_para_conta_existente()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  usuario uuid;
begin
  select pc.usuario_id into usuario from public.perfis_contato pc where lower(pc.email) = new.email;
  if usuario is not null then
    perform privado.aplicar_convite(new, usuario);
  end if;
  return null;
end;
$$;

create trigger convites_aplicar_se_ja_tem_conta
after insert on public.convites
for each row execute function privado.convite_para_conta_existente();

-- Conta nova: só com convite. Cria o perfil e aplica os convites pendentes.
create function privado.nova_conta()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  c public.convites;
  email_normal text := lower(btrim(coalesce(new.email, '')));
begin
  if not exists (select 1 from public.convites cv where cv.email = email_normal and cv.aceito_em is null) then
    raise exception 'Este e-mail não tem convite para o Conecta AMVE.' using errcode = '42501';
  end if;

  insert into public.perfis (id, nome)
  values (
    new.id,
    coalesce((select cv.nome from public.convites cv where cv.email = email_normal and cv.aceito_em is null and cv.nome is not null order by cv.criado_em limit 1), '')
  );
  insert into public.perfis_contato (usuario_id, email) values (new.id, email_normal);

  for c in select * from public.convites cv where cv.email = email_normal and cv.aceito_em is null order by cv.criado_em loop
    perform privado.aplicar_convite(c, new.id);
  end loop;

  return new;
end;
$$;

create trigger auth_users_nova_conta
after insert on auth.users
for each row execute function privado.nova_conta();

-- ---------------------------------------------------------------------------
-- Admin: dar ou tirar o papel de Admin (nunca deixa o app sem nenhum)
-- ---------------------------------------------------------------------------

create function public.definir_admin(usuario uuid, valor boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then
    raise exception 'Só o Admin pode fazer isso.' using errcode = '42501';
  end if;
  if not valor and (select count(*) from public.perfis p where p.eh_admin and p.id <> usuario) = 0 then
    raise exception 'O app precisa de pelo menos um Admin.' using errcode = '23514';
  end if;
  update public.perfis set eh_admin = valor where id = usuario;
end;
$$;

revoke all on function public.definir_admin(uuid, boolean) from public, anon;
grant execute on function public.definir_admin(uuid, boolean) to authenticated;

-- Carimbo de atualização.
create function privado.tocar_atualizado_em()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger perfis_atualizado_em before update on public.perfis
for each row execute function privado.tocar_atualizado_em();
create trigger perfis_contato_atualizado_em before update on public.perfis_contato
for each row execute function privado.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Permissões da API (explícitas: nada de permissão automática)
-- ---------------------------------------------------------------------------

revoke all on public.perfis, public.perfis_contato, public.grupos, public.membros_grupo, public.convites from anon, authenticated;

grant select on public.perfis to authenticated;
-- eh_admin fica fora: só muda por definir_admin.
grant update (nome, foto_url, cidade, empresa, bio) on public.perfis to authenticated;

grant select on public.perfis_contato to authenticated;
grant update (telefone) on public.perfis_contato to authenticated;

grant select, insert, update, delete on public.grupos to authenticated;
grant select, insert, delete on public.membros_grupo to authenticated;
grant update (papel) on public.membros_grupo to authenticated;
grant select, insert, delete on public.convites to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.perfis enable row level security;
alter table public.perfis_contato enable row level security;
alter table public.grupos enable row level security;
alter table public.membros_grupo enable row level security;
alter table public.convites enable row level security;

-- Perfis: todos os logados veem o básico (diretório de embaixadores).
create policy perfis_ler on public.perfis for select to authenticated using (true);
create policy perfis_editar on public.perfis for update to authenticated
  using (id = (select auth.uid()) or (select privado.eh_admin()))
  with check (id = (select auth.uid()) or (select privado.eh_admin()));

-- Contato: o próprio, quem divide grupo e o Admin.
create policy contato_ler on public.perfis_contato for select to authenticated
  using (usuario_id = (select auth.uid()) or (select privado.eh_admin()) or privado.divide_grupo(usuario_id));
create policy contato_editar on public.perfis_contato for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

-- Grupos: todos veem; só o Admin mexe.
create policy grupos_ler on public.grupos for select to authenticated using (true);
create policy grupos_criar on public.grupos for insert to authenticated with check ((select privado.eh_admin()));
create policy grupos_editar on public.grupos for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
create policy grupos_apagar on public.grupos for delete to authenticated using ((select privado.eh_admin()));

-- Membros: todos veem. Admin mexe em tudo; coordenador inclui e tira embaixadores do seu grupo.
create policy membros_ler on public.membros_grupo for select to authenticated using (true);
create policy membros_incluir on public.membros_grupo for insert to authenticated
  with check ((select privado.eh_admin()) or (papel = 'embaixador' and privado.coordena(grupo_id)));
create policy membros_mudar_papel on public.membros_grupo for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
create policy membros_remover on public.membros_grupo for delete to authenticated
  using ((select privado.eh_admin()) or (papel = 'embaixador' and privado.coordena(grupo_id)));

-- Convites: Admin vê todos; coordenador vê os do seu grupo; cada um vê os que fez.
create policy convites_ler on public.convites for select to authenticated
  using (
    (select privado.eh_admin())
    or convidado_por = (select auth.uid())
    or (grupo_id is not null and privado.coordena(grupo_id))
  );
-- A regra de quem convida quem está no gatilho convites_validar (mensagem clara).
create policy convites_criar on public.convites for insert to authenticated
  with check ((select privado.eh_admin()) or (papel = 'embaixador' and privado.coordena(grupo_id)));
create policy convites_cancelar on public.convites for delete to authenticated
  using (aceito_em is null and ((select privado.eh_admin()) or convidado_por = (select auth.uid())));
