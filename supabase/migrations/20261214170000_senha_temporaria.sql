-- Login por senha temporária.
--
-- Admin ou coordenador cadastra a pessoa (convite + conta criada pelo servidor do app)
-- com uma senha temporária. No primeiro acesso a pessoa troca a senha.
-- Quem esquece a senha pede uma nova a quem pode gerar (Admin, ou o coordenador
-- de um grupo onde a pessoa é embaixadora).

alter table public.perfis add column senha_temporaria boolean not null default false;
-- Sem grant de update nessa coluna: só o servidor do app (service role) muda.

-- Quem pode gerar senha nova para esta pessoa?
create function public.posso_redefinir_senha(usuario uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select usuario <> auth.uid() and (
    privado.eh_admin()
    or (
      -- Coordenador só mexe em quem é embaixador no grupo dele e não é Admin.
      not exists (select 1 from public.perfis p where p.id = usuario and p.eh_admin)
      and exists (
        select 1
        from public.membros_grupo eu
        join public.membros_grupo ele on ele.grupo_id = eu.grupo_id
        where eu.usuario_id = auth.uid() and eu.papel = 'coordenador'
          and ele.usuario_id = usuario and ele.papel = 'embaixador'
      )
    )
  )
$$;

revoke all on function public.posso_redefinir_senha(uuid) from public, anon;
grant execute on function public.posso_redefinir_senha(uuid) to authenticated;
