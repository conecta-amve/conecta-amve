-- Sugestões de melhoria do app. Qualquer pessoa logada envia e vê as próprias;
-- só o Admin vê todas, muda a situação (nova, lida, resolvida) e apaga.

create table public.sugestoes (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid default auth.uid() references public.perfis (id) on delete set null,
  texto text not null check (length(btrim(texto)) between 3 and 2000),
  situacao text not null default 'nova' check (situacao in ('nova', 'lida', 'resolvida')),
  criado_em timestamptz not null default now()
);

create index sugestoes_criado_em on public.sugestoes (criado_em desc);

grant select on public.sugestoes to authenticated;
-- O autor sai sempre de auth.uid() (padrão da coluna): ninguém envia em nome de outra pessoa.
grant insert (texto) on public.sugestoes to authenticated;
grant update (situacao), delete on public.sugestoes to authenticated;

alter table public.sugestoes enable row level security;

create policy sugestoes_ler on public.sugestoes for select to authenticated
  using (autor_id = (select auth.uid()) or (select privado.eh_admin()));
create policy sugestoes_enviar on public.sugestoes for insert to authenticated
  with check (autor_id = (select auth.uid()));
create policy sugestoes_situacao on public.sugestoes for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
create policy sugestoes_apagar on public.sugestoes for delete to authenticated using ((select privado.eh_admin()));
