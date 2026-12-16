-- Textos do app editáveis pelo Admin (começa com "Sobre o app"). Todos leem; só o Admin edita.
-- O texto usa marcações simples (**negrito**, *itálico*, ## título, - lista, [link](https://...)).

create table public.textos_app (
  chave text primary key check (chave ~ '^[a-z_]{2,40}$'),
  texto text not null default '' check (length(texto) <= 20000),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid() references public.perfis (id) on delete set null
);

grant select on public.textos_app to authenticated;
grant update (texto, atualizado_em, atualizado_por) on public.textos_app to authenticated;

alter table public.textos_app enable row level security;

create policy textos_ler on public.textos_app for select to authenticated using (true);
create policy textos_editar on public.textos_app for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));

insert into public.textos_app (chave, texto) values
  ('sobre', E'## Conecta AMVE\n\nApp dos **Embaixadores** do Programa Conecta AMVE, no Vale Europeu.');
