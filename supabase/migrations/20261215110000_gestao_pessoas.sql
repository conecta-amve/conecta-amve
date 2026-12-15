-- Gestão de pessoas pelo Admin: primeiro acesso, edição do perfil completo e exclusão.
--
-- Primeiro acesso: gravado uma vez, quando o Auth registra o primeiro login da pessoa
-- (last_sign_in_at sai de vazio). Enquanto vazio, a Gestão mostra "Aguardando".
-- Contato (telefone, nascimento): além da própria pessoa, o Admin pode editar.
-- Exclusão: só o Admin, nunca a si mesmo. O servidor confere com posso_excluir e apaga
-- a conta no Auth; o resto sai em cascata (o que a pessoa escreveu ou publicou fica sem autor).

alter table public.perfis add column primeiro_acesso_em timestamptz;
-- Sem grant de update: só o gatilho grava.

create function privado.registrar_primeiro_acesso()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.last_sign_in_at is not null and old.last_sign_in_at is null then
    update public.perfis set primeiro_acesso_em = new.last_sign_in_at
    where id = new.id and primeiro_acesso_em is null;
  end if;
  return null;
end;
$$;

create trigger usuarios_primeiro_acesso
after update of last_sign_in_at on auth.users
for each row execute function privado.registrar_primeiro_acesso();

-- Quem já entrou antes desta migração: o login mais antigo do registro do Auth, ou o último que se sabe.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'auth' and table_name = 'audit_log_entries') then
    execute $q$
      update public.perfis p set primeiro_acesso_em = coalesce((
        select min(a.created_at) from auth.audit_log_entries a
        where a.payload ->> 'action' = 'login' and a.payload ->> 'actor_id' = p.id::text
      ), u.last_sign_in_at)
      from auth.users u
      where u.id = p.id and u.last_sign_in_at is not null and p.primeiro_acesso_em is null
    $q$;
  else
    update public.perfis p set primeiro_acesso_em = u.last_sign_in_at
    from auth.users u
    where u.id = p.id and u.last_sign_in_at is not null and p.primeiro_acesso_em is null;
  end if;
end;
$$;

drop policy contato_editar on public.perfis_contato;
create policy contato_editar on public.perfis_contato for update to authenticated
  using (usuario_id = (select auth.uid()) or (select privado.eh_admin()))
  with check (usuario_id = (select auth.uid()) or (select privado.eh_admin()));

create function public.posso_excluir(usuario uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select privado.eh_admin() and usuario is distinct from auth.uid()
    and exists (select 1 from public.perfis where id = usuario);
$$;

revoke all on function public.posso_excluir(uuid) from public, anon;
grant execute on function public.posso_excluir(uuid) to authenticated;
