// Testa as migrações num Postgres em memória (PGlite), sem Docker.
// Roda com: npm run test:db
//
// Monta um schema "auth" mínimo (users e uid()) e os papéis anon e authenticated,
// como no Supabase, aplica todas as migrações em ordem e confere as regras de acesso.

import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const PASTA = join(import.meta.dirname, "..", "migrations");

const db = new PGlite();

await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated, service_role;
`);

for (const arquivo of readdirSync(PASTA).filter((a) => a.endsWith(".sql")).sort()) {
  try {
    await db.exec(readFileSync(join(PASTA, arquivo), "utf8"));
  } catch (erro) {
    console.error(`Falha ao aplicar ${arquivo}`);
    throw erro;
  }
}

// ---------------------------------------------------------------------------
// Ajudantes
// ---------------------------------------------------------------------------

const ids = {};
let falhas = 0;
let total = 0;

async function teste(nome, fn) {
  total++;
  try {
    await fn();
    console.log(`ok   ${nome}`);
  } catch (erro) {
    falhas++;
    console.log(`ERRO ${nome}\n     ${erro.message}`);
  }
}

/** Roda SQL como um papel (anon ou usuário logado) numa transação. Desfaz no fim, a menos que manter. */
async function como(usuario, fn, { manter = false } = {}) {
  await db.exec("begin");
  try {
    if (usuario === "anon") {
      await db.exec("set local role anon");
    } else {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [usuario]);
      await db.exec("set local role authenticated");
    }
    const resultado = await fn();
    await db.exec(manter ? "commit" : "rollback");
    return resultado;
  } catch (erro) {
    await db.exec("rollback");
    throw erro;
  }
}

async function linhas(sql, params = []) {
  return (await db.query(sql, params)).rows;
}

async function falha(fn, trecho) {
  let erro;
  try {
    await fn();
  } catch (e) {
    erro = e;
  }
  assert.ok(erro, "era para falhar e não falhou");
  if (trecho) assert.match(erro.message, trecho);
}

/** Simula o primeiro login (o Supabase cria a linha em auth.users). */
async function criarConta(email) {
  return (await linhas("insert into auth.users (email) values ($1) returning id", [email]))[0].id;
}

// ---------------------------------------------------------------------------
// Cadastro fechado e primeiro Admin
// ---------------------------------------------------------------------------

await teste("e-mail sem convite não cria conta", async () => {
  await falha(() => criarConta("intruso@teste.local"), /não tem convite/);
  assert.equal((await linhas("select count(*)::int as n from public.perfis"))[0].n, 0);
});

await teste("primeiro Admin nasce de convite feito pelo painel do banco", async () => {
  await db.query("insert into public.convites (email, nome, papel) values ('Admin@Teste.local ', 'Admin', 'admin')");
  ids.admin = await criarConta("admin@teste.local");
  const [perfil] = await linhas("select nome, eh_admin from public.perfis where id = $1", [ids.admin]);
  assert.deepEqual(perfil, { nome: "Admin", eh_admin: true });
  const [convite] = await linhas("select aceito_por from public.convites where email = 'admin@teste.local'");
  assert.equal(convite.aceito_por, ids.admin);
});

// ---------------------------------------------------------------------------
// Grupos e convites
// ---------------------------------------------------------------------------

await teste("Admin cria grupos", async () => {
  await como(
    ids.admin,
    async () => {
      ids.gaspar = (await linhas("insert into public.grupos (nome, cidade) values ('Gaspar', 'Gaspar') returning id"))[0].id;
      ids.pomerode = (await linhas("insert into public.grupos (nome, cidade) values ('Pomerode', 'Pomerode') returning id"))[0].id;
    },
    { manter: true },
  );
  assert.ok(ids.gaspar && ids.pomerode);
});

await teste("Admin convida coordenador de Gaspar e a conta nasce com o papel", async () => {
  await como(
    ids.admin,
    () => db.query("insert into public.convites (email, nome, papel, grupo_id) values ('coord@teste.local', 'Coord', 'coordenador', $1)", [ids.gaspar]),
    { manter: true },
  );
  ids.coord = await criarConta("coord@teste.local");
  const [m] = await linhas("select papel from public.membros_grupo where usuario_id = $1 and grupo_id = $2", [ids.coord, ids.gaspar]);
  assert.equal(m.papel, "coordenador");
});

await teste("segundo coordenador no mesmo grupo é recusado", async () => {
  await falha(
    () => como(ids.admin, () => db.query("insert into public.convites (email, papel, grupo_id) values ('outro@teste.local', 'coordenador', $1)", [ids.gaspar])),
    /já tem coordenador/,
  );
});

await teste("coordenador convida embaixador só no seu grupo e só como embaixador", async () => {
  await como(
    ids.coord,
    () => db.query("insert into public.convites (email, papel, grupo_id) values ('emb@teste.local', 'embaixador', $1)", [ids.gaspar]),
    { manter: true },
  );
  await falha(() =>
    como(ids.coord, () => db.query("insert into public.convites (email, papel, grupo_id) values ('x@teste.local', 'embaixador', $1)", [ids.pomerode])),
  );
  await falha(() => como(ids.coord, () => db.query("insert into public.convites (email, papel) values ('x@teste.local', 'admin')")));
  ids.emb = await criarConta("emb@teste.local");
  const [m] = await linhas("select papel from public.membros_grupo where usuario_id = $1", [ids.emb]);
  assert.equal(m.papel, "embaixador");
});

await teste("embaixador não cria grupo nem convida", async () => {
  await falha(() => como(ids.emb, () => db.query("insert into public.grupos (nome) values ('Timbó')")));
  await falha(() =>
    como(ids.emb, () => db.query("insert into public.convites (email, papel, grupo_id) values ('y@teste.local', 'embaixador', $1)", [ids.gaspar])),
  );
});

await teste("convite para quem já tem conta vale na hora (papel por grupo)", async () => {
  await como(
    ids.admin,
    () => db.query("insert into public.convites (email, papel, grupo_id) values ('coord@teste.local', 'embaixador', $1)", [ids.pomerode]),
    { manter: true },
  );
  const papeis = await linhas("select g.nome, m.papel from public.membros_grupo m join public.grupos g on g.id = m.grupo_id where m.usuario_id = $1 order by g.nome", [ids.coord]);
  assert.deepEqual(papeis, [
    { nome: "Gaspar", papel: "coordenador" },
    { nome: "Pomerode", papel: "embaixador" },
  ]);
});

// ---------------------------------------------------------------------------
// Perfis e contato
// ---------------------------------------------------------------------------

await teste("ninguém se torna Admin sozinho", async () => {
  await falha(() => como(ids.emb, () => db.query("update public.perfis set eh_admin = true where id = $1", [ids.emb])), /permission denied/);
  await falha(() => como(ids.emb, () => db.query("select public.definir_admin($1, true)", [ids.emb])), /Só o Admin/);
});

await teste("cada um edita o próprio perfil e não o dos outros", async () => {
  await como(ids.emb, () => db.query("update public.perfis set nome = 'Emb' where id = $1", [ids.emb]), { manter: true });
  const r = await como(ids.emb, () => db.query("update public.perfis set nome = 'Hack' where id = $1", [ids.coord]));
  assert.equal(r.affectedRows, 0);
  assert.equal((await linhas("select nome from public.perfis where id = $1", [ids.emb]))[0].nome, "Emb");
});

await teste("contato só para quem divide grupo", async () => {
  await db.query("insert into public.convites (email, papel, grupo_id) values ('pom@teste.local', 'embaixador', $1)", [ids.pomerode]);
  ids.pom = await criarConta("pom@teste.local");
  const vistoPeloColega = await como(ids.coord, () => linhas("select email from public.perfis_contato where usuario_id = $1", [ids.emb]));
  assert.equal(vistoPeloColega.length, 1);
  const vistoPorOutroGrupo = await como(ids.pom, () => linhas("select email from public.perfis_contato where usuario_id = $1", [ids.emb]));
  assert.equal(vistoPorOutroGrupo.length, 0);
  const nomeVisivel = await como(ids.pom, () => linhas("select nome from public.perfis where id = $1", [ids.emb]));
  assert.equal(nomeVisivel.length, 1);
});

// ---------------------------------------------------------------------------
// Membros
// ---------------------------------------------------------------------------

await teste("coordenador não promove ninguém a coordenador", async () => {
  await falha(() =>
    como(ids.coord, () => db.query("insert into public.membros_grupo (grupo_id, usuario_id, papel) values ($1, $2, 'coordenador')", [ids.gaspar, ids.pom])),
  );
  const r = await como(ids.coord, () => db.query("update public.membros_grupo set papel = 'coordenador' where usuario_id = $1", [ids.emb]));
  assert.equal(r.affectedRows, 0);
});

await teste("coordenador remove embaixador do seu grupo, não de outro", async () => {
  const outro = await como(ids.coord, () => db.query("delete from public.membros_grupo where usuario_id = $1", [ids.pom]));
  assert.equal(outro.affectedRows, 0);
  const seu = await como(ids.coord, () => db.query("delete from public.membros_grupo where usuario_id = $1", [ids.emb]));
  assert.equal(seu.affectedRows, 1);
});

await teste("o app nunca fica sem Admin", async () => {
  await falha(() => como(ids.admin, () => db.query("select public.definir_admin($1, false)", [ids.admin])), /pelo menos um Admin/);
});

await teste("visitante sem login não lê nada", async () => {
  for (const tabela of ["perfis", "perfis_contato", "grupos", "membros_grupo", "convites"]) {
    await falha(() => como("anon", () => db.query(`select * from public.${tabela}`)), /permission denied/);
  }
});

// ---------------------------------------------------------------------------
// Senha temporária
// ---------------------------------------------------------------------------

await teste("ninguém tira a própria marca de senha temporária", async () => {
  await db.query("update public.perfis set senha_temporaria = true where id = $1", [ids.pom]);
  await falha(() => como(ids.pom, () => db.query("update public.perfis set senha_temporaria = false where id = $1", [ids.pom])), /permission denied/);
});

await teste("quem pode gerar senha nova", async () => {
  // Admin: qualquer pessoa, menos ele mesmo.
  const pode = (quem, alvo) => como(quem, async () => (await linhas("select public.posso_redefinir_senha($1) as ok", [alvo]))[0].ok);
  assert.equal(await pode(ids.admin, ids.pom), true);
  assert.equal(await pode(ids.admin, ids.admin), false);
  // Coordenador de Gaspar: embaixador de Gaspar sim; de Pomerode não; Admin não.
  assert.equal(await pode(ids.coord, ids.emb), true);
  assert.equal(await pode(ids.coord, ids.pom), false);
  await db.query("insert into public.membros_grupo (grupo_id, usuario_id, papel) values ($1, $2, 'embaixador')", [ids.gaspar, ids.admin]);
  assert.equal(await pode(ids.coord, ids.admin), false);
  // Embaixador: ninguém.
  assert.equal(await pode(ids.emb, ids.pom), false);
});

console.log(`\n${total - falhas} de ${total} testes passaram.`);
if (falhas) process.exit(1);
