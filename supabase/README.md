# Banco de dados (Supabase)

Projeto `conecta-amve` (região São Paulo). Cada mudança no banco vira uma migração em `supabase/migrations/`, no formato `AAAAMMDDHHMMSS_descricao.sql`. Nada de alterar tabela pelo painel.

## Migrações

| Arquivo | O que faz |
| --- | --- |
| `20261214150000_base_pessoas_grupos_convites.sql` | Perfis, contato, grupos, membros com papel por grupo (um coordenador por grupo), convites, funções de acesso no schema `privado`, gatilho que só aceita conta nova com convite, `definir_admin` e RLS |
| `20261214170000_senha_temporaria.sql` | `perfis.senha_temporaria` (só o servidor muda) e `posso_redefinir_senha(usuario)`: Admin para qualquer um; coordenador para embaixadores do seu grupo |
| `20261223120000_reforco_acesso.sql` | Coordenador só gera senha para quem está apenas nos grupos dele; pessoa inativa deixa de ler e gravar nas tabelas também pela API; permissões explícitas em todas as tabelas; push e endereços conferidos no banco |

## Regras

- Toda tabela nova traz RLS e `grant` explícito para `authenticated`. O `anon` não lê nada. Nada é concedido automaticamente a objeto novo.
- Toda tabela nova traz também a política restritiva `so_conta_ativa` (o teste cobra).
- A API do Supabase usa `pg_safeupdate`: `UPDATE` e `DELETE` sempre com `WHERE`.
- Migração nova entra com teste novo em `supabase/testes/migracoes.test.mjs` (`npm run test:db`, PGlite, sem Docker).

## Como as contas nascem

1. Admin ou coordenador cadastra a pessoa na tela **Equipe**. O app grava o convite com o login de quem cadastra (RLS e gatilho conferem a permissão) e cria a conta pela chave de serviço, com senha temporária.
2. O gatilho em `auth.users` cria o perfil e aplica o convite.
3. No primeiro acesso, o app manda para `/trocar-senha`.

O primeiro Admin nasce de um convite gravado pelo SQL Editor (`insert into public.convites (email, nome, papel) values (..., 'admin')`) e de uma conta criada em Authentication > Users > Add user, com "Auto Confirm User".

## Configuração do painel

- Authentication > Sign In / Providers: desligar **Allow new users to sign up**. As contas só nascem pelo app.
- Authentication > URL Configuration: Site URL `https://app.conectaamve.com.br`.
- Vercel: `SUPABASE_SERVICE_ROLE_KEY` nas variáveis do projeto (só servidor).
