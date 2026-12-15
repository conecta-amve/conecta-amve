-- Metas 2027 por grupo, com painel para todos. O geral soma os grupos.
-- Meta automática: o app conta a partir dos dados (eventos por formato, reuniões, presença,
-- embaixadores ativos, hélices). Meta manual: o Admin lança o realizado de cada grupo.
-- O realizado automático é calculado na hora, nunca gravado.

create table public.metas (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.programa_itens (id) on delete set null,
  titulo text not null check (length(btrim(titulo)) between 2 and 160),
  indicador text not null default 'manual'
    check (indicador in ('manual', 'eventos_formato', 'reunioes', 'presenca_media', 'embaixadores_ativos', 'helices')),
  formato_id uuid references public.formatos_evento (id) on delete set null,
  alvo_padrao numeric check (alvo_padrao is null or alvo_padrao >= 0),
  ano int not null default 2027 check (ano between 2026 and 2100),
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Alvo de um grupo (quando difere do padrão) e o realizado das metas manuais.
create table public.metas_grupos (
  meta_id uuid not null references public.metas (id) on delete cascade,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  alvo numeric check (alvo is null or alvo >= 0),
  realizado numeric check (realizado is null or realizado >= 0),
  atualizado_em timestamptz not null default now(),
  primary key (meta_id, grupo_id)
);

create index metas_grupos_grupo_idx on public.metas_grupos (grupo_id);

grant select on public.metas, public.metas_grupos to authenticated;
grant insert (item_id, titulo, indicador, formato_id, alvo_padrao, ano, ordem, ativo),
  update (item_id, titulo, indicador, formato_id, alvo_padrao, ano, ordem, ativo), delete on public.metas to authenticated;
grant insert (meta_id, grupo_id, alvo, realizado), update (alvo, realizado), delete on public.metas_grupos to authenticated;

alter table public.metas enable row level security;
alter table public.metas_grupos enable row level security;

create policy metas_ler on public.metas for select to authenticated using (true);
create policy metas_criar on public.metas for insert to authenticated with check ((select privado.eh_admin()));
create policy metas_editar on public.metas for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
create policy metas_apagar on public.metas for delete to authenticated using ((select privado.eh_admin()));

create policy metas_grupos_ler on public.metas_grupos for select to authenticated using (true);
create policy metas_grupos_criar on public.metas_grupos for insert to authenticated with check ((select privado.eh_admin()));
create policy metas_grupos_editar on public.metas_grupos for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
create policy metas_grupos_apagar on public.metas_grupos for delete to authenticated using ((select privado.eh_admin()));

create trigger metas_grupos_atualizado before update on public.metas_grupos
  for each row execute function privado.programa_atualizado();

-- Painel: cada meta ativa x cada grupo ativo, com alvo e realizado.
-- Todos os logados veem o painel inteiro (decisão do Junior). Só números, nunca nomes.
create function public.painel_metas()
returns table (meta_id uuid, grupo_id uuid, alvo numeric, realizado numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Entre para ver as metas.' using errcode = '42501';
  end if;

  return query
  select
    m.id,
    g.id,
    coalesce(mg.alvo, m.alvo_padrao),
    case m.indicador
      when 'manual' then mg.realizado
      when 'eventos_formato' then (
        select count(distinct e.id)::numeric
        from public.eventos e
        join public.eventos_destinos d on d.evento_id = e.id and d.grupo_id = g.id
        where e.formato_id = m.formato_id and e.inicio < now()
          and extract(year from e.inicio at time zone 'America/Sao_Paulo') = m.ano)
      when 'reunioes' then (
        select count(distinct e.id)::numeric
        from public.eventos e
        join public.eventos_destinos d on d.evento_id = e.id and d.grupo_id = g.id
        where e.tipo = 'reuniao' and e.inicio < now()
          and extract(year from e.inicio at time zone 'America/Sao_Paulo') = m.ano)
      when 'presenca_media' then (
        select case when count(*) = 0 then null
          else round(100.0 * count(*) filter (where p.checkin = 'presente') / count(*)) end
        from public.presencas p
        where p.checkin is not null and p.evento_id in (
          select e.id
          from public.eventos e
          join public.eventos_destinos d on d.evento_id = e.id and d.grupo_id = g.id
          where e.tipo = 'reuniao' and e.inicio < now()
            and extract(year from e.inicio at time zone 'America/Sao_Paulo') = m.ano))
      when 'embaixadores_ativos' then (
        select count(*)::numeric
        from public.membros_grupo mb
        join public.perfis pf on pf.id = mb.usuario_id
        where mb.grupo_id = g.id and pf.ativo)
      when 'helices' then (
        select count(distinct pf.helice)::numeric
        from public.membros_grupo mb
        join public.perfis pf on pf.id = mb.usuario_id
        where mb.grupo_id = g.id and pf.ativo and pf.helice is not null)
    end
  from public.metas m
  cross join public.grupos g
  left join public.metas_grupos mg on mg.meta_id = m.id and mg.grupo_id = g.id
  where m.ativo and g.ativo;
end;
$$;

revoke all on function public.painel_metas() from public, anon;
grant execute on function public.painel_metas() to authenticated;

-- Formato novo para contar as capacitações automaticamente.
insert into public.formatos_evento (nome, ordem) values ('Capacitação', 9) on conflict (nome) do nothing;

-- Metas iniciais (Junior, 2026-12-15). Alvos sem número ficam vazios até o Admin preencher.
insert into public.metas (ordem, titulo, indicador, formato_id, alvo_padrao, item_id)
select v.ordem, v.titulo, v.indicador, f.id, v.alvo,
  (select i.id from public.programa_itens i where i.secao = v.secao and i.titulo = v.item limit 1)
from (values
  (1, 'Dia do Summit na cidade do grupo', 'eventos_formato', 'Summit Vale Europeu', 1, 'prioridade', 'Summit Vale Europeu'),
  (2, 'Innovation Day do grupo', 'eventos_formato', 'Innovation Day', 1, 'prioridade', 'Innovation Day'),
  (3, 'Negócios inscritos na Pré-incubadora Virtual', 'manual', null, null, 'prioridade', 'Virtual AMVE'),
  (4, 'Reuniões no ano', 'reunioes', null, 11, 'objetivo', 'Gerar valor aos embaixadores'),
  (5, 'Presença média nas reuniões (%)', 'presenca_media', null, 70, 'objetivo', 'Gerar valor aos embaixadores'),
  (6, 'Hélices representadas no grupo', 'helices', null, 4, 'objetivo', 'Buscar representatividade das 4 hélices nos municípios'),
  (7, 'Embaixadores ativos', 'embaixadores_ativos', null, null, 'frente', 'Mais embaixadores'),
  (8, 'Capacitações no ano', 'eventos_formato', 'Capacitação', null, 'objetivo', 'Capacitar embaixadores'),
  (9, 'Empresas conectadas', 'manual', null, null, 'objetivo', 'Reforçar a conexão com empresas')
) as v (ordem, titulo, indicador, formato, alvo, secao, item)
left join public.formatos_evento f on f.nome = v.formato;

-- O Summit passa por Apiúna, Timbó, Pomerode, Gaspar e Indaial: os outros grupos não têm dia.
insert into public.metas_grupos (meta_id, grupo_id, alvo)
select m.id, g.id, 0
from public.metas m, public.grupos g
where m.titulo = 'Dia do Summit na cidade do grupo'
  and g.nome in ('Benedito Novo e Doutor Pedrinho', 'Rio dos Cedros');
