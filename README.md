# Conecta AMVE

App dos Embaixadores do Programa Conecta AMVE. PWA em Next.js + Supabase, hospedado na Vercel.

## Rodar local

```bash
cp .env.example .env.local   # preencha com as chaves do Supabase
npm install
npm run dev
```

Acesse http://localhost:3000.

## Checagens

```bash
npm run lint
npm run typecheck
npm run test:db   # regras de acesso do banco, num Postgres em memória
npm run build
```

As mesmas rodam no CI a cada pull request.
