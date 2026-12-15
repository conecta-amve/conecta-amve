-- Formatos de evento (Café & Conexões, Innovation Day, CIB.Talks...).
-- Lista cadastrada pelo Admin; todos leem. Cada evento pode ter um formato.

create table public.formatos_evento (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (length(btrim(nome)) between 2 and 60),
  ativo boolean not null default true,
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

grant select on public.formatos_evento to authenticated;
grant insert (nome, ativo, ordem), update (nome, ativo, ordem), delete on public.formatos_evento to authenticated;

alter table public.formatos_evento enable row level security;

create policy formatos_ler on public.formatos_evento for select to authenticated using (true);
create policy formatos_criar on public.formatos_evento for insert to authenticated with check ((select privado.eh_admin()));
create policy formatos_editar on public.formatos_evento for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
create policy formatos_apagar on public.formatos_evento for delete to authenticated using ((select privado.eh_admin()));

-- Os formatos do Planejamento 2027. O Admin muda, desativa ou cria outros em Gestão.
insert into public.formatos_evento (nome, ordem) values
  ('Café & Conexões', 1),
  ('Conecta Chopp', 2),
  ('Innovation Day', 3),
  ('CIB.Talks', 4),
  ('Startup Weekend', 5),
  ('Hackathon', 6),
  ('WCD', 7),
  ('Summit Vale Europeu', 8);

alter table public.eventos add column formato_id uuid references public.formatos_evento (id) on delete set null;
-- Quem edita o evento (regra de eventos_editar) escolhe o formato.
grant update (formato_id) on public.eventos to authenticated;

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
  e.lembrar_1_dia_antes,
  e.imagem_url,
  e.formato_id,
  f.nome as formato
from public.eventos e
left join public.presencas p on p.evento_id = e.id and p.usuario_id = auth.uid()
left join public.formatos_evento f on f.id = e.formato_id;
