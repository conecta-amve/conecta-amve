-- Programa 2027: o planejamento do ano dentro do app (papéis, objetivos, prioridades e frentes).
-- Todos os logados leem; só o Admin cadastra, edita e apaga.
-- Custos e decisões ficam fora do app (decisão do Junior, 2026-12-15).

create table public.programa_itens (
  id uuid primary key default gen_random_uuid(),
  secao text not null check (secao in ('papel_cidades', 'papel_programa', 'objetivo', 'prioridade', 'frente')),
  titulo text not null check (length(btrim(titulo)) between 2 and 200),
  rotulo text check (rotulo is null or length(rotulo) <= 40),
  detalhe text check (detalhe is null or length(detalhe) <= 2000),
  ordem int not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index programa_itens_secao on public.programa_itens (secao, ordem);

grant select on public.programa_itens to authenticated;
grant insert (secao, titulo, rotulo, detalhe, ordem), update (titulo, rotulo, detalhe, ordem), delete on public.programa_itens to authenticated;

alter table public.programa_itens enable row level security;

create policy programa_ler on public.programa_itens for select to authenticated using (true);
create policy programa_criar on public.programa_itens for insert to authenticated with check ((select privado.eh_admin()));
create policy programa_editar on public.programa_itens for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
create policy programa_apagar on public.programa_itens for delete to authenticated using ((select privado.eh_admin()));

create function privado.programa_atualizado() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger programa_atualizado before update on public.programa_itens
  for each row execute function privado.programa_atualizado();

-- Conteúdo inicial: o que está na página Planejamento 2027. O Admin ajusta em Gestão.
insert into public.programa_itens (secao, ordem, titulo, rotulo, detalhe) values
  ('papel_cidades', 1, 'Ampliação da rede de embaixadores', null, null),
  ('papel_cidades', 2, 'Mapeamento de eventos nas cidades', null, null),
  ('papel_cidades', 3, 'Realização / co-realização de eventos', null, null),
  ('papel_cidades', 4, 'Divulgação das ações', null, null),
  ('papel_cidades', 5, 'Identificar oportunidades', null, null),
  ('papel_cidades', 6, 'Ser elo de conexão com hélices', null, null),
  ('papel_cidades', 7, 'Ter responsabilidade e seguir o código de ética do Gene', null, null),
  ('papel_programa', 1, 'Unificar plataforma de mapeamento', null, null),
  ('papel_programa', 2, 'Apresentar Manual e portfólio', null, null),
  ('papel_programa', 3, 'Buscar parceiros para infraestrutura e serviços nas cidades', null, null),
  ('papel_programa', 4, 'CRM', null, null),
  ('papel_programa', 5, 'Calendário unificado', null, null),
  ('papel_programa', 6, 'Articulação de eventos', null, null),
  ('papel_programa', 7, 'Organização da comunicação e plano de divulgação', null, null),
  ('papel_programa', 8, 'Apresentar ações que fomentem apoio à inovação nas empresas', null, null),
  ('papel_programa', 9, 'Parcerias com entidades de formação de talentos', null, null),
  ('papel_programa', 10, 'Aproximação com instituições de ensino para desenvolvimento de projetos', null, null),
  ('papel_programa', 11, 'Articulação com acesso à Capital', null, null),
  ('papel_programa', 12, 'Articulação com governanças regionais', null, null),
  ('papel_programa', 13, 'Articulação com projetos estaduais', null, null),
  ('papel_programa', 14, 'Articulação com Poder Público Municipal', null, null),
  ('objetivo', 1, 'Gerar valor aos embaixadores', null, null),
  ('objetivo', 2, 'Buscar representatividade das 4 hélices nos municípios', null, null),
  ('objetivo', 3, 'Capacitar embaixadores', null, null),
  ('objetivo', 4, 'Fortalecer o reconhecimento do Conecta AMVE, do Gene e dos embaixadores como atores de fomento à inovação nos municípios', null, null),
  ('objetivo', 5, 'Reforçar a conexão com empresas', null, null),
  ('prioridade', 1, 'Summit Vale Europeu', 'Maio', E'Seis cidades em cinco dias, de 10 a 14 de maio.\n10 Apiúna\n11 Timbó\n12 Pomerode\n13 Gaspar\n13 Indaial\n14 Blumenau'),
  ('prioridade', 2, 'Virtual AMVE', 'Online', E'Versão 100% virtual da pré-incubação do Gene Start, exclusiva para participantes das cidades da AMVE que estejam conectados aos embaixadores.\nUm ciclo completo da pré-incubadora.'),
  ('prioridade', 3, 'Innovation Day', 'Itinerante', 'Edições itinerantes, passando pelas cidades.'),
  ('frente', 1, 'Mais embaixadores', null, E'Aumentar o número de embaixadores\nGerar valor e conhecimento\nEmissão de certificados\nManual prático do embaixador'),
  ('frente', 2, 'Portfólio de serviços', null, 'Preparar um portfólio de serviços e parceiros conectados ao Gene'),
  ('frente', 3, 'Comunicação', null, E'Release mensal do Conecta AMVE\n?Perfis de Instagram: manter 5 ou centralizar em apenas um'),
  ('frente', 4, 'Pré-incubadora e incubadora', null, 'Aproximar a pré-incubadora e a incubadora das cidades'),
  ('frente', 5, 'Inovação social', null, E'Turmas do Guru para Guri nas cidades\nApoio ao Geração Empreendedora\nFomentar novos programas'),
  ('frente', 6, 'Instituições de ensino', null, E'Aproximar para conectar talentos com empresas\nConectar projetos e P&D com indústrias\nApoiar ações de formação de talentos');
