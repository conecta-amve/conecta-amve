# Banco de dados (Supabase)

Projeto `conecta-amve` (região São Paulo). Cada mudança no banco vira uma migração em `supabase/migrations/`, no formato `AAAAMMDDHHMMSS_descricao.sql`. Nada de alterar tabela pelo painel.

## Migrações

| Arquivo | O que faz |
| --- | --- |
| `20261214150000_base_pessoas_grupos_convites.sql` | Perfis, contato, grupos, membros com papel por grupo (um coordenador por grupo), convites, funções de acesso no schema `privado`, gatilho que só aceita conta nova com convite, `definir_admin` e RLS |

## Regras

- Toda tabela nova traz RLS e `grant` explícito para `authenticated`. O `anon` não lê nada.
- A API do Supabase usa `pg_safeupdate`: `UPDATE` e `DELETE` sempre com `WHERE`.
- Migração nova entra com teste novo em `supabase/testes/migracoes.test.mjs` (`npm run test:db`, PGlite, sem Docker).

## Depois de aplicar a primeira migração

1. **Primeiro Admin.** No SQL Editor do painel:
   ```sql
   insert into public.convites (email, nome, papel) values ('seu@email.com', 'Seu nome', 'admin');
   ```
   Depois é só entrar no app com esse e-mail.
2. **E-mail com código.** Em Authentication > Email Templates > Magic Link, troque o corpo para mostrar o código: `Seu código de acesso ao Conecta AMVE: {{ .Token }}`.
3. **Endereços.** Em Authentication > URL Configuration, Site URL `https://app.conectaamve.com.br` e, em Redirect URLs, `http://localhost:3000/**`.
4. **SMTP próprio.** Em Authentication > SMTP Settings, configure o remetente conectaamve@institutogene.org.br. O e-mail padrão do Supabase tem limite baixo por hora.
