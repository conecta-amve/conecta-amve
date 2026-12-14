# Conecta AMVE: instruções para o Claude Code

App dos Embaixadores do Programa Conecta AMVE (Vale Europeu, SC). Responda em português do Brasil.

## Contexto

- Primeiro entregável é PWA, em app.conectaamve.com.br. Sem lojas de aplicativos por enquanto.
- Três papéis: **Admin** (coordenação geral do projeto, global), **Coordenador** (um por grupo) e **Embaixador** (pode estar em vários grupos). O papel é por grupo: coordenador de um grupo pode ser só embaixador em outro.
- Cadastro fechado: só entra quem foi cadastrado. Admin ou coordenador cadastra a pessoa com senha temporária (tela Equipe) e ela cria a própria senha no primeiro acesso. Esqueceu a senha: o coordenador gera uma nova. Não há envio de e-mail no login.
- Design das telas: canvas em https://claude.ai/artifact/NfX9mA1i1pesVnTqAHrpBR.
- Proposta técnica completa: https://claude.ai/artifact/2AYPk6DmiEJH9CSs7ZxNKv.

## Stack

Next.js (App Router) + TypeScript + Tailwind 4, Supabase (Postgres, Auth, Storage, Realtime), Vercel.

Esta versão do Next.js tem mudanças em relação ao que você conhece (por exemplo, `proxy.ts` no lugar de `middleware.ts`). Leia o guia em `node_modules/next/dist/docs/` antes de usar uma API que não conhece.

## Regras que não se negociam

1. **Permissão mora no banco.** Toda tabela tem RLS e grants explícitos para `authenticated`. Nada de filtrar só no código do app. Funções de acesso ficam no schema `privado` (`eh_admin()`, `meus_grupos()`, `coordena(grupo)`, `divide_grupo(pessoa)`).
2. **Toda regra de acesso tem teste** em `supabase/testes/migracoes.test.mjs`. Migração nova entra com teste novo.
3. **Conteúdo geral é do Admin; conteúdo de grupo é do coordenador daquele grupo.**
4. **Admin não lê conversa direta entre duas pessoas.**
5. **Contato (e-mail, telefone) só para quem divide grupo** com a pessoa, e para o Admin.
6. **Calculado não se grava:** não lidas, próximo evento, percentual de presença e progresso de conquistas saem de consultas.
7. **Chave de serviço (`SUPABASE_SERVICE_ROLE_KEY`) só no servidor** e só depois de conferir a permissão de quem pediu com o cliente normal (RLS ou função do banco, como `posso_redefinir_senha`).
8. **Segredos nunca entram no Git.** Só `.env.example` com nomes de variáveis.
9. **Banco muda só por migração** em `supabase/migrations/`, aplicada depois do merge.

## Textos e estilo

- Interface e documentação em português do Brasil, tom direto.
- Nunca usar travessão (em dash) em nenhum texto, nem em código de interface.
- Visual: fundo #0F0E0E, roxo #5B0E91 como destaque, Montserrat nos títulos e Quicksand no corpo.

## Onde está o contexto

- `docs/01-escopo.md`: telas e papéis
- `docs/02-modelo-de-dados.md`: tabelas planejadas e o que já existe
- `docs/03-decisoes.md`: decisões tomadas e por quê
- `supabase/README.md`: migrações e como subir
