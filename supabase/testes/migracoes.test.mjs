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
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, last_sign_in_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated, service_role;
  -- O Supabase dá tudo a esses papéis em cada objeto novo do schema public; o teste imita isso.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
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

// ---------------------------------------------------------------------------
// Eventos e presença
// Estado aqui: coord coordena Gaspar; emb e admin são embaixadores em Gaspar; pom é embaixador em Pomerode.
// ---------------------------------------------------------------------------

const criarEvento = (quem, args) =>
  como(
    quem,
    async () =>
      (
        await linhas(
          `select public.criar_evento(tipo => $1, titulo => $2, inicio => $3, alcance => $4, grupos => $5, pessoas => $6) as id`,
          [args.tipo, args.titulo, args.inicio ?? "2027-01-16 08:30-03", args.alcance, args.grupos ?? [], args.pessoas ?? []],
        )
      )[0].id,
    { manter: true },
  );
const vejo = async (quem, evento) =>
  (await como(quem, () => linhas("select id from public.eventos where id = $1", [evento]))).length === 1;

await teste("qualquer pessoa cria compromisso pessoal, e só ela vê", async () => {
  ids.evPessoal = await criarEvento(ids.emb, { tipo: "lembrete", titulo: "Ligar para a Lince", alcance: "pessoal" });
  assert.equal(await vejo(ids.emb, ids.evPessoal), true);
  assert.equal(await vejo(ids.coord, ids.evPessoal), false);
  assert.equal(await vejo(ids.admin, ids.evPessoal), false);
});

await teste("reunião não pode ser pessoal", async () => {
  await falha(() => criarEvento(ids.emb, { tipo: "reuniao", titulo: "Reunião", alcance: "pessoal" }), /Reunião precisa/);
});

await teste("embaixador não cria evento para grupo, todos ou pessoas", async () => {
  await falha(() => criarEvento(ids.emb, { tipo: "evento", titulo: "Festa", alcance: "grupos", grupos: [ids.gaspar] }), /coordenador/);
  await falha(() => criarEvento(ids.emb, { tipo: "evento", titulo: "Festa", alcance: "todos" }), /Só o Admin/);
  await falha(() => criarEvento(ids.coord, { tipo: "evento", titulo: "Festa", alcance: "pessoas", pessoas: [ids.emb] }), /Só o Admin/);
});

await teste("coordenador agenda reunião do seu grupo, não de outro", async () => {
  await falha(
    () => criarEvento(ids.coord, { tipo: "reuniao", titulo: "Reunião Pomerode", alcance: "grupos", grupos: [ids.pomerode] }),
    /grupo que coordena/,
  );
  assert.equal((await linhas("select count(*)::int as n from public.eventos where titulo = 'Reunião Pomerode'"))[0].n, 0);
  ids.reuniao = await criarEvento(ids.coord, { tipo: "reuniao", titulo: "Reunião embaixadores Gaspar", alcance: "grupos", grupos: [ids.gaspar] });
  assert.equal(await vejo(ids.emb, ids.reuniao), true);
  assert.equal(await vejo(ids.pom, ids.reuniao), false);
  assert.equal(await vejo(ids.admin, ids.reuniao), true);
});

await teste("grupo sem nenhum grupo escolhido não é aceito", async () => {
  await falha(() => criarEvento(ids.coord, { tipo: "reuniao", titulo: "Sem grupo", alcance: "grupos" }), /pelo menos um grupo/);
});

await teste("Admin escolhe o público: todos, público ou pessoas", async () => {
  ids.evTodos = await criarEvento(ids.admin, { tipo: "evento", titulo: "Encontro geral", alcance: "todos" });
  ids.evPublico = await criarEvento(ids.admin, { tipo: "evento", titulo: "Palestra aberta", alcance: "publico" });
  ids.evPessoa = await criarEvento(ids.admin, { tipo: "reuniao", titulo: "Conversa com Pomerode", alcance: "pessoas", pessoas: [ids.pom] });
  assert.equal(await vejo(ids.pom, ids.evTodos), true);
  assert.equal(await vejo(ids.pom, ids.evPublico), true);
  assert.equal(await vejo(ids.pom, ids.evPessoa), true);
  assert.equal(await vejo(ids.emb, ids.evPessoa), false);
});

await teste("público só entra na minha agenda quando eu digo que vou", async () => {
  const naMinha = async () =>
    (await como(ids.pom, () => linhas("select na_minha from public.agenda where id = $1", [ids.evPublico])))[0].na_minha;
  assert.equal(await naMinha(), false);
  await como(ids.pom, () => db.query("select public.responder_presenca($1, 'vou')", [ids.evPublico]), { manter: true });
  assert.equal(await naMinha(), true);
  const todos = await como(ids.pom, () => linhas("select na_minha from public.agenda where id = $1", [ids.evTodos]));
  assert.equal(todos[0].na_minha, true);
});

await teste("só quem criou edita; Admin edita o que não é pessoal", async () => {
  const editar = (quem, ev) => como(quem, () => db.query("update public.eventos set titulo = 'Novo título' where id = $1", [ev]));
  assert.equal((await editar(ids.emb, ids.reuniao)).affectedRows, 0);
  assert.equal((await editar(ids.coord, ids.reuniao)).affectedRows, 1);
  assert.equal((await editar(ids.admin, ids.reuniao)).affectedRows, 1);
  assert.equal((await editar(ids.admin, ids.evPessoal)).affectedRows, 0);
  await falha(() => como(ids.coord, () => db.query("update public.eventos set alcance = 'todos' where id = $1", [ids.reuniao])), /permission denied/);
});

await teste("confirmação: cada um responde a sua, só do que vê", async () => {
  await como(ids.emb, () => db.query("select public.responder_presenca($1, 'talvez')", [ids.reuniao]), { manter: true });
  await falha(() => como(ids.pom, () => db.query("select public.responder_presenca($1, 'vou')", [ids.reuniao])), /não encontrado/);
  await falha(() => como(ids.emb, () => db.query("insert into public.presencas (evento_id, usuario_id, resposta) values ($1, $2, 'vou')", [ids.reuniao, ids.pom])), /permission denied/);
  await falha(() => como(ids.emb, () => db.query("select public.responder_presenca($1, 'vou')", [ids.evPessoal])), /pessoal/);
});

await teste("quem vê as confirmações da reunião", async () => {
  const n = async (quem) => (await como(quem, () => linhas("select usuario_id from public.presencas where evento_id = $1", [ids.reuniao]))).length;
  assert.equal(await n(ids.coord), 1);
  assert.equal(await n(ids.admin), 1);
  assert.equal(await n(ids.emb), 1);
  assert.equal(await n(ids.pom), 0);
});

await teste("check-in: coordenador do grupo ou Admin, nunca o embaixador", async () => {
  await como(ids.coord, () => db.query("select public.registrar_checkin($1, $2, 'presente')", [ids.reuniao, ids.emb]), { manter: true });
  const [p] = await linhas("select resposta, checkin, checkin_por from public.presencas where evento_id = $1 and usuario_id = $2", [ids.reuniao, ids.emb]);
  assert.deepEqual(p, { resposta: "talvez", checkin: "presente", checkin_por: ids.coord });
  await falha(() => como(ids.emb, () => db.query("select public.registrar_checkin($1, $2, 'presente')", [ids.reuniao, ids.emb])), /Só o Admin/);
  await falha(() => como(ids.coord, () => db.query("select public.registrar_checkin($1, $2, 'presente')", [ids.evPessoa, ids.pom])), /Só o Admin/);
  await como(ids.admin, () => db.query("select public.registrar_checkin($1, $2, 'ausente')", [ids.evPessoa, ids.pom]));
});

await teste("visitante sem login não lê a agenda", async () => {
  for (const tabela of ["eventos", "eventos_destinos", "presencas", "agenda"]) {
    await falha(() => como("anon", () => db.query(`select * from public.${tabela}`)), /permission denied/);
  }
});

// ---------------------------------------------------------------------------
// Categorias e pessoa ativa
// ---------------------------------------------------------------------------

await teste("evento aceita só as categorias conhecidas", async () => {
  const id = await como(
    ids.coord,
    async () =>
      (await linhas("select public.criar_evento(tipo => 'evento', titulo => 'Feira', inicio => now(), alcance => 'grupos', grupos => $1, categorias => '{cib,ecossistema}') as id", [[ids.gaspar]]))[0].id,
    { manter: true },
  );
  const [e] = await como(ids.emb, () => linhas("select categorias, posso_editar from public.agenda where id = $1", [id]));
  assert.deepEqual(e, { categorias: ["cib", "ecossistema"], posso_editar: false });
  const [c] = await como(ids.coord, () => linhas("select posso_editar from public.agenda where id = $1", [id]));
  assert.equal(c.posso_editar, true);
  await falha(() => como(ids.coord, () => db.query("update public.eventos set categorias = '{outra}' where id = $1", [id])), /check/);
});

await teste("só o Admin inativa pessoas, e nunca a si mesmo", async () => {
  await falha(() => como(ids.coord, () => db.query("select public.definir_ativo($1, false)", [ids.emb])), /Só o Admin/);
  await falha(() => como(ids.admin, () => db.query("select public.definir_ativo($1, false)", [ids.admin])), /a si mesmo/);
  await falha(() => como(ids.emb, () => db.query("update public.perfis set ativo = false where id = $1", [ids.emb])), /permission denied/);
  await como(ids.admin, () => db.query("select public.definir_ativo($1, false)", [ids.pom]), { manter: true });
  assert.equal((await linhas("select ativo from public.perfis where id = $1", [ids.pom]))[0].ativo, false);
  // Volta a ficar ativa: os próximos testes usam esta pessoa.
  await como(ids.admin, () => db.query("select public.definir_ativo($1, true)", [ids.pom]), { manter: true });
});

// ---------------------------------------------------------------------------
// Dados do perfil
// ---------------------------------------------------------------------------

await teste("cada um edita os próprios dados, não os de outro", async () => {
  await como(ids.emb, () =>
    db.query("update public.perfis set instituicao = 'Lince Tech', helice = 'empresa', cidade = 'Gaspar' where id = $1", [ids.emb]),
  );
  await como(ids.emb, () => db.query("update public.perfis_contato set nascimento = '1990-05-10', telefone = '47 99999' where usuario_id = $1", [ids.emb]));
  const outro = await como(ids.emb, () => db.query("update public.perfis set instituicao = 'X' where id = $1", [ids.coord]));
  assert.equal(outro.affectedRows, 0);
  await falha(() => como(ids.emb, () => db.query("update public.perfis set helice = 'outra' where id = $1", [ids.emb])), /check/);
  await falha(() => como(ids.emb, () => db.query("update public.perfis_contato set email = 'novo@x.local' where usuario_id = $1", [ids.emb])), /permission denied/);
});

await teste("data de nascimento só para quem divide grupo", async () => {
  await db.query("update public.perfis_contato set nascimento = '1990-05-10' where usuario_id = $1", [ids.emb]);
  const colega = await como(ids.coord, () => linhas("select nascimento from public.perfis_contato where usuario_id = $1", [ids.emb]));
  assert.equal(colega.length, 1);
  const estranho = await como(ids.pom, () => linhas("select nascimento from public.perfis_contato where usuario_id = $1", [ids.emb]));
  assert.equal(estranho.length, 0);
});

// ---------------------------------------------------------------------------
// Notícias
// ---------------------------------------------------------------------------

const publicar = (quem, args) =>
  como(
    quem,
    async () =>
      (await linhas("select public.publicar_noticia(titulo => $1, texto => 'Texto', alcance => $2, grupos => $3) as id", [args.titulo, args.alcance, args.grupos ?? []]))[0].id,
    { manter: true },
  );
const vejoNoticia = async (quem, id) => (await como(quem, () => linhas("select id from public.publicacoes where id = $1", [id]))).length === 1;

await teste("Admin publica para todos ou para grupos", async () => {
  ids.notTodos = await publicar(ids.admin, { titulo: "Bem-vindos", alcance: "todos" });
  ids.notPom = await publicar(ids.admin, { titulo: "Só Pomerode", alcance: "grupos", grupos: [ids.pomerode] });
  assert.equal(await vejoNoticia(ids.emb, ids.notTodos), true);
  assert.equal(await vejoNoticia(ids.emb, ids.notPom), false);
  assert.equal(await vejoNoticia(ids.pom, ids.notPom), true);
});

await teste("coordenador publica só no grupo que coordena", async () => {
  await falha(() => publicar(ids.coord, { titulo: "Para todos", alcance: "todos" }), /Só o Admin publica/);
  await falha(() => publicar(ids.coord, { titulo: "Em Pomerode", alcance: "grupos", grupos: [ids.pomerode] }), /grupo que coordena/);
  ids.notGaspar = await publicar(ids.coord, { titulo: "Reunião confirmada", alcance: "grupos", grupos: [ids.gaspar] });
  assert.equal(await vejoNoticia(ids.emb, ids.notGaspar), true);
  assert.equal(await vejoNoticia(ids.pom, ids.notGaspar), false);
});

await teste("embaixador não publica; só autor e Admin apagam", async () => {
  await falha(() => publicar(ids.emb, { titulo: "Minha", alcance: "grupos", grupos: [ids.gaspar] }), /Só o Admin publica/);
  const r = await como(ids.emb, () => db.query("delete from public.publicacoes where id = $1", [ids.notGaspar]));
  assert.equal(r.affectedRows, 0);
  const a = await como(ids.admin, () => db.query("delete from public.publicacoes where id = $1", [ids.notGaspar]));
  assert.equal(a.affectedRows, 1);
});

// ---------------------------------------------------------------------------
// Tarefas
// ---------------------------------------------------------------------------

const criarTarefa = (quem, titulo, responsaveis = []) =>
  como(quem, async () => (await linhas("select public.criar_tarefa(titulo => $1, responsaveis => $2) as id", [titulo, responsaveis]))[0].id, { manter: true });
const vejoTarefa = async (quem, id) => (await como(quem, () => linhas("select id from public.tarefas where id = $1", [id]))).length === 1;

await teste("embaixador cria tarefa só para si", async () => {
  ids.tarefaPropria = await criarTarefa(ids.emb, "Ler o material");
  const [r] = await linhas("select usuario_id from public.tarefas_responsaveis where tarefa_id = $1", [ids.tarefaPropria]);
  assert.equal(r.usuario_id, ids.emb);
  await falha(() => criarTarefa(ids.emb, "Para o colega", [ids.coord]), /grupo que coordena/);
});

await teste("coordenador passa tarefa para o seu grupo, não para outro", async () => {
  ids.tarefaCoord = await criarTarefa(ids.coord, "Trazer convidados", [ids.emb]);
  await falha(() => criarTarefa(ids.coord, "Para Pomerode", [ids.pom]), /grupo que coordena/);
  assert.equal(await vejoTarefa(ids.emb, ids.tarefaCoord), true);
  assert.equal(await vejoTarefa(ids.pom, ids.tarefaCoord), false);
  assert.equal(await vejoTarefa(ids.coord, ids.tarefaPropria), false);
});

await teste("Admin passa tarefa para qualquer pessoa", async () => {
  const id = await criarTarefa(ids.admin, "Enviar fotos", [ids.pom, ids.emb]);
  assert.equal(await vejoTarefa(ids.pom, id), true);
});

await teste("responsável comenta e conclui só a própria", async () => {
  await como(ids.emb, () => db.query("select public.atualizar_minha_tarefa($1, true, 'Feito')", [ids.tarefaCoord]), { manter: true });
  const [r] = await linhas("select comentario, concluida_em is not null as ok from public.tarefas_responsaveis where tarefa_id = $1", [ids.tarefaCoord]);
  assert.deepEqual(r, { comentario: "Feito", ok: true });
  await falha(() => como(ids.pom, () => db.query("select public.atualizar_minha_tarefa($1, true, null)", [ids.tarefaCoord])), /não encontrada/);
  await falha(() => como(ids.emb, () => db.query("update public.tarefas_responsaveis set comentario = 'x'")), /permission denied/);
  const edit = await como(ids.emb, () => db.query("update public.tarefas set titulo = 'Outro' where id = $1", [ids.tarefaCoord]));
  assert.equal(edit.affectedRows, 0);
});

// ---------------------------------------------------------------------------
// Mensagens
// ---------------------------------------------------------------------------

const enviar = (quem, conversa, texto) => como(quem, () => db.query("insert into public.mensagens (conversa_id, texto) values ($1, $2)", [conversa, texto]), { manter: true });
const leio = async (quem, conversa) => (await como(quem, () => linhas("select id from public.mensagens where conversa_id = $1", [conversa]))).length;

await teste("cada grupo tem a sua conversa, e só os membros entram", async () => {
  const [c] = await linhas("select id from public.conversas where grupo_id = $1", [ids.gaspar]);
  ids.conversaGaspar = c.id;
  await enviar(ids.emb, ids.conversaGaspar, "Bom dia, Gaspar");
  assert.equal(await leio(ids.coord, ids.conversaGaspar), 1);
  assert.equal(await leio(ids.pom, ids.conversaGaspar), 0);
  await falha(() => enviar(ids.pom, ids.conversaGaspar, "Oi"), /row-level security/);
  const novo = await como(ids.admin, async () => (await linhas("insert into public.grupos (nome) values ('Blumenau') returning id"))[0].id, { manter: true });
  assert.equal((await linhas("select count(*)::int as n from public.conversas where grupo_id = $1", [novo]))[0].n, 1);
});

await teste("conversa direta: só as duas pessoas, nem o Admin lê", async () => {
  await db.query("update public.perfis set ativo = true where id = $1", [ids.pom]);
  await falha(() => como(ids.emb, () => linhas("select public.abrir_conversa($1)", ["00000000-0000-0000-0000-000000000000"])), /não encontrada/);
  ids.direta = await como(ids.emb, async () => (await linhas("select public.abrir_conversa($1) as id", [ids.pom]))[0].id, { manter: true });
  const denovo = await como(ids.pom, async () => (await linhas("select public.abrir_conversa($1) as id", [ids.emb]))[0].id, { manter: true });
  assert.equal(denovo, ids.direta);
  await enviar(ids.emb, ids.direta, "Oi, Pomerode");
  assert.equal(await leio(ids.pom, ids.direta), 1);
  assert.equal(await leio(ids.admin, ids.direta), 0);
  assert.equal(await leio(ids.coord, ids.direta), 0);
});

await teste("ninguém escreve em nome de outro", async () => {
  await como(ids.emb, () => db.query("insert into public.mensagens (conversa_id, texto, autor_id) values ($1, 'teste', $2)", [ids.direta, ids.pom]), { manter: true });
  const [m] = await linhas("select autor_id from public.mensagens where texto = 'teste'");
  assert.equal(m.autor_id, ids.emb);
});

await teste("não lidas somem quando a pessoa abre a conversa", async () => {
  const naoLidas = async () => (await como(ids.pom, () => linhas("select nao_lidas from public.minhas_conversas where id = $1", [ids.direta])))[0].nao_lidas;
  assert.equal(await naoLidas(), 2);
  await como(ids.pom, () => db.query("select public.marcar_lida($1)", [ids.direta]), { manter: true });
  assert.equal(await naoLidas(), 0);
  const [titulo] = await como(ids.pom, () => linhas("select titulo from public.minhas_conversas where id = $1", [ids.direta]));
  assert.equal(titulo.titulo, (await linhas("select nome from public.perfis where id = $1", [ids.emb]))[0].nome);
});

// ---------------------------------------------------------------------------
// Alertas e push
// ---------------------------------------------------------------------------

const meusAlertas = (quem, tipo, ref) =>
  como(quem, () => linhas("select titulo, texto, link, lido_em from public.alertas where tipo = $1 and ref_id = $2", [tipo, ref]));

await teste("tarefa nova gera alerta só para o responsável", async () => {
  const tarefa = await criarTarefa(ids.coord, "Levar o banner", [ids.emb]);
  const [a] = await meusAlertas(ids.emb, "tarefa", tarefa);
  assert.equal(a.titulo, "Nova tarefa: Levar o banner");
  assert.equal((await meusAlertas(ids.coord, "tarefa", tarefa)).length, 0);
  assert.equal((await meusAlertas(ids.admin, "tarefa", tarefa)).length, 0);
  const propria = await criarTarefa(ids.emb, "Anotar ideias");
  assert.equal((await meusAlertas(ids.emb, "tarefa", propria)).length, 0);
});

await teste("mensagem gera um alerta por conversa, e abrir a conversa apaga", async () => {
  await enviar(ids.emb, ids.conversaGaspar, "Primeira");
  await enviar(ids.emb, ids.conversaGaspar, "Segunda");
  const alertas = await meusAlertas(ids.coord, "mensagem", ids.conversaGaspar);
  assert.equal(alertas.length, 1);
  assert.equal(alertas[0].texto, "Segunda");
  assert.equal(alertas[0].lido_em, null);
  assert.equal((await meusAlertas(ids.emb, "mensagem", ids.conversaGaspar)).length, 0);
  await como(ids.coord, () => db.query("select public.marcar_lida($1)", [ids.conversaGaspar]), { manter: true });
  assert.notEqual((await meusAlertas(ids.coord, "mensagem", ids.conversaGaspar))[0].lido_em, null);
  await enviar(ids.admin, ids.conversaGaspar, "Terceira");
  assert.equal((await meusAlertas(ids.coord, "mensagem", ids.conversaGaspar))[0].lido_em, null);
  await enviar(ids.emb, ids.direta, "Oi de novo");
  assert.equal((await meusAlertas(ids.pom, "mensagem", ids.direta)).length, 1);
  assert.equal((await meusAlertas(ids.admin, "mensagem", ids.direta)).length, 0);
});

await teste("reunião nova avisa o grupo, ou todos quando é para todos", async () => {
  const doGrupo = await criarEvento(ids.coord, { tipo: "reuniao", titulo: "Reunião do mês", alcance: "grupos", grupos: [ids.gaspar] });
  assert.equal((await meusAlertas(ids.emb, "reuniao", doGrupo)).length, 1);
  assert.equal((await meusAlertas(ids.pom, "reuniao", doGrupo)).length, 0);
  assert.equal((await meusAlertas(ids.coord, "reuniao", doGrupo)).length, 0);
  const geral = await criarEvento(ids.admin, { tipo: "reuniao", titulo: "Encontro geral", alcance: "todos" });
  assert.equal((await meusAlertas(ids.pom, "reuniao", geral)).length, 1);
  assert.equal((await meusAlertas(ids.emb, "reuniao", doGrupo))[0].link, `/agenda/${doGrupo}`);
  assert.equal((await meusAlertas(ids.pom, "reuniao", geral))[0].link, `/agenda/${geral}`);
  const evento = await criarEvento(ids.coord, { tipo: "evento", titulo: "Café", alcance: "grupos", grupos: [ids.gaspar] });
  assert.equal((await meusAlertas(ids.emb, "reuniao", evento)).length, 0);
});

await teste("alerta é de quem recebe: ninguém cria, lê ou marca o de outro", async () => {
  await falha(() => como(ids.admin, () => db.query("insert into public.alertas (usuario_id, tipo, ref_id, titulo, link) values ($1, 'tarefa', gen_random_uuid(), 'x', '/')", [ids.emb])), /permission denied/);
  const n = await como(ids.coord, async () => (await db.query("update public.alertas set lido_em = now() where usuario_id = $1", [ids.emb])).affectedRows);
  assert.equal(n, 0);
  await falha(() => como(ids.emb, () => db.query("update public.alertas set titulo = 'x'")), /permission denied/);
});

await teste("assinatura de push fica com quem entrou por último no aparelho", async () => {
  const salvar = (quem) => como(quem, () => db.query("select public.salvar_push('https://web.push.apple.com/abc', 'p', 'a')"), { manter: true });
  await salvar(ids.emb);
  await salvar(ids.pom);
  assert.equal((await como(ids.emb, () => linhas("select id from public.push_assinaturas"))).length, 0);
  assert.equal((await como(ids.pom, () => linhas("select id from public.push_assinaturas"))).length, 1);
  await falha(() => como("anon", () => db.query("select public.salvar_push('https://x', 'p', 'a')")), /permission denied/);
});

await teste("imagem do evento: só quem gerencia o evento põe ou troca", async () => {
  const id = await criarEvento(ids.coord, { tipo: "evento", titulo: "Feira com foto", alcance: "grupos", grupos: [ids.gaspar] });
  const url = "https://exemplo.supabase.co/storage/v1/object/public/eventos/x/foto.webp";
  const mudar = (quem, valor) => como(quem, async () => (await db.query("update public.eventos set imagem_url = $2 where id = $1", [id, valor])).affectedRows);
  assert.equal(await mudar(ids.emb, url), 0);
  assert.equal(await mudar(ids.coord, url), 1);
  await como(ids.coord, () => db.query("update public.eventos set imagem_url = $2 where id = $1", [id, url]), { manter: true });
  const [e] = await como(ids.emb, () => linhas("select imagem_url from public.agenda where id = $1", [id]));
  assert.equal(e.imagem_url, url);
  await falha(() => como(ids.coord, () => db.query("update public.eventos set imagem_url = 'javascript:x' where id = $1", [id])), /check/);
});

await teste("Instagram e LinkedIn: cada um edita o seu, só link https, todos leem", async () => {
  const mudar = (quem, alvo, valor) =>
    como(quem, async () => (await db.query("update public.perfis set instagram = $2 where id = $1", [alvo, valor])).affectedRows);
  assert.equal(await mudar(ids.emb, ids.emb, "https://instagram.com/embaixador"), 1);
  assert.equal(await mudar(ids.coord, ids.emb, "https://instagram.com/outro"), 0);
  await falha(() => mudar(ids.emb, ids.emb, "javascript:alert(1)"), /check/);
  await como(ids.emb, () => db.query("update public.perfis set linkedin = 'https://linkedin.com/in/emb' where id = $1", [ids.emb]), { manter: true });
  const [p] = await como(ids.pom, () => linhas("select linkedin from public.perfis where id = $1", [ids.emb]));
  assert.equal(p.linkedin, "https://linkedin.com/in/emb");
});

await teste("confirmações: só quem organiza vê a lista, e cobrar avisa quem não respondeu", async () => {
  const lista = (quem, ev) => como(quem, () => linhas("select * from public.confirmacoes($1)", [ev]));
  const ev = await criarEvento(ids.coord, { tipo: "reuniao", titulo: "Reunião de confirmação", alcance: "grupos", grupos: [ids.gaspar] });
  await como(ids.emb, () => db.query("select public.responder_presenca($1, 'vou')", [ev]), { manter: true });

  const doCoord = await lista(ids.coord, ev);
  const emb = doCoord.find((l) => l.usuario_id === ids.emb);
  assert.equal(emb.resposta, "vou");
  assert.equal(emb.posso_checkin, true);
  assert.ok(doCoord.some((l) => l.usuario_id === ids.coord));
  assert.equal(doCoord.some((l) => l.usuario_id === ids.pom), false);
  assert.equal((await lista(ids.admin, ev)).length, doCoord.length);
  assert.equal((await lista(ids.emb, ev)).length, 0);
  assert.equal((await lista(ids.pom, ev)).length, 0);

  await falha(() => como(ids.emb, () => db.query("select public.cobrar_resposta($1)", [ev])), /organiza/);
  const [{ n }] = await como(ids.coord, () => linhas("select public.cobrar_resposta($1) as n", [ev]), { manter: true });
  assert.equal(n, doCoord.filter((l) => !l.resposta && l.usuario_id !== ids.coord).length);
  assert.equal((await meusAlertas(ids.emb, "reuniao", ev))[0].titulo, "Nova reunião: Reunião de confirmação");

  const geral = await criarEvento(ids.admin, { tipo: "evento", titulo: "Encontro de todos", alcance: "todos" });
  const doAdmin = await lista(ids.admin, geral);
  assert.ok(doAdmin.some((l) => l.usuario_id === ids.pom));
  const doCoordGeral = await lista(ids.coord, geral);
  assert.equal(doCoordGeral.some((l) => l.usuario_id === ids.pom), false);
  assert.ok(doCoordGeral.some((l) => l.usuario_id === ids.emb));
  const [{ n: cobrados }] = await como(ids.admin, () => linhas("select public.cobrar_resposta($1) as n", [geral]), { manter: true });
  assert.ok(cobrados >= 1);
  assert.equal((await meusAlertas(ids.pom, "evento", geral))[0].titulo, "Confirme sua presença: Encontro de todos");
});

await teste("notificações: cada um escolhe o push por tipo, e evento novo também avisa", async () => {
  const pushPendente = async (quem, tipo, ref) =>
    (await db.query("select push_enviado_em from public.alertas where usuario_id = $1 and tipo = $2 and ref_id = $3", [quem, tipo, ref])).rows[0]
      ?.push_enviado_em === null;

  const cafe = await criarEvento(ids.coord, { tipo: "evento", titulo: "Café do grupo", alcance: "grupos", grupos: [ids.gaspar] });
  const [a] = await meusAlertas(ids.emb, "evento", cafe);
  assert.equal(a.titulo, "Novo evento: Café do grupo");
  assert.equal(await pushPendente(ids.emb, "evento", cafe), true);

  await como(ids.emb, () => db.query("select public.salvar_preferencias_notificacao(true, true, false, true)"), { manter: true });
  const [pref] = await como(ids.emb, () => linhas("select evento, reuniao from public.preferencias_notificacao"));
  assert.equal(pref.evento, false);
  assert.equal(pref.reuniao, true);
  assert.equal((await como(ids.coord, () => linhas("select * from public.preferencias_notificacao"))).length, 0);
  await falha(() => como(ids.emb, () => db.query("update public.preferencias_notificacao set tarefa = false")), /permission denied/);

  const outro = await criarEvento(ids.coord, { tipo: "evento", titulo: "Visita técnica", alcance: "grupos", grupos: [ids.gaspar] });
  assert.equal((await meusAlertas(ids.emb, "evento", outro)).length, 1);
  assert.equal(await pushPendente(ids.emb, "evento", outro), false);
  const reuniao = await criarEvento(ids.coord, { tipo: "reuniao", titulo: "Reunião com push", alcance: "grupos", grupos: [ids.gaspar] });
  assert.equal(await pushPendente(ids.emb, "reuniao", reuniao), true);
  await como(ids.emb, () => db.query("select public.salvar_preferencias_notificacao(true, true, true, true)"), { manter: true });
});

await teste("gestão: primeiro acesso gravado uma vez, Admin edita contato e só ele exclui (nunca a si)", async () => {
  await db.query("insert into public.convites (email, papel, grupo_id) values ('novo@teste.local', 'embaixador', $1)", [ids.gaspar]);
  const novo = await criarConta("novo@teste.local");
  const acesso = async () => (await linhas("select primeiro_acesso_em from public.perfis where id = $1", [novo]))[0].primeiro_acesso_em;
  assert.equal(await acesso(), null);
  await db.query("update auth.users set last_sign_in_at = '2026-12-15 09:00-03' where id = $1", [novo]);
  const primeiro = await acesso();
  assert.ok(primeiro);
  await db.query("update auth.users set last_sign_in_at = '2026-12-20 09:00-03' where id = $1", [novo]);
  assert.equal((await acesso()).getTime(), primeiro.getTime());
  await falha(() => como(novo, () => db.query("update public.perfis set primeiro_acesso_em = null where id = $1", [novo])), /permission denied/);

  await como(ids.admin, () => db.query("update public.perfis_contato set telefone = '47 99999-0000' where usuario_id = $1", [novo]), { manter: true });
  assert.equal((await linhas("select telefone from public.perfis_contato where usuario_id = $1", [novo]))[0].telefone, "47 99999-0000");
  await como(ids.coord, () => db.query("update public.perfis_contato set telefone = 'x' where usuario_id = $1", [novo]), { manter: true });
  assert.equal((await linhas("select telefone from public.perfis_contato where usuario_id = $1", [novo]))[0].telefone, "47 99999-0000");

  const pode = (quem, alvo) => como(quem, async () => (await linhas("select public.posso_excluir($1) as ok", [alvo]))[0].ok);
  assert.equal(await pode(ids.admin, novo), true);
  assert.equal(await pode(ids.admin, ids.admin), false);
  assert.equal(await pode(ids.coord, novo), false);
  assert.equal(await pode(novo, novo), false);

  // Excluir uma conta com histórico (mensagens, tarefas, presenças, alertas) não trava em nenhuma tabela.
  await db.query("delete from auth.users where id = $1", [ids.emb]);
  assert.equal((await linhas("select 1 from public.perfis where id = $1", [ids.emb])).length, 0);
});

await teste("resumos: grupo só para quem é dele, respostas só para quem vê o evento", async () => {
  const ano = new Date().getFullYear();
  const passada = await criarEvento(ids.coord, { tipo: "reuniao", titulo: "Reunião passada", alcance: "grupos", grupos: [ids.gaspar], inicio: `${ano}-01-02 08:30-03` });
  await criarEvento(ids.coord, { tipo: "reuniao", titulo: "Reunião futura", alcance: "grupos", grupos: [ids.gaspar], inicio: `${ano}-12-31 23:00-03` });
  await como(ids.coord, () => db.query("select public.registrar_checkin($1, $2, 'presente')", [passada, ids.admin]), { manter: true });
  await como(ids.coord, () => db.query("select public.registrar_checkin($1, $2, 'ausente')", [passada, ids.coord]), { manter: true });

  const [r] = await como(ids.admin, () => linhas("select * from public.resumo_grupo($1)", [ids.gaspar]));
  assert.ok(r.reunioes_ano >= 2);
  assert.ok(r.reunioes_feitas >= 1);
  assert.equal(r.presenca_media, 50);
  await falha(() => como(ids.pom, () => db.query("select * from public.resumo_grupo($1)", [ids.gaspar])), /Só quem é do grupo/);

  await como(ids.admin, () => db.query("select public.responder_presenca($1, 'vou')", [passada]), { manter: true });
  const [c] = await como(ids.coord, () => linhas("select * from public.resumo_respostas($1)", [passada]));
  assert.equal(c.vou, 1);
  assert.equal(c.talvez, 0);
  await falha(() => como(ids.pom, () => db.query("select * from public.resumo_respostas($1)", [passada])), /não encontrado/);
});

await teste("formatos de evento: só o Admin cadastra, todos leem, quem edita o evento escolhe", async () => {
  const lidos = await como(ids.pom, () => linhas("select nome from public.formatos_evento order by ordem"));
  assert.equal(lidos[0].nome, "Café & Conexões");
  await falha(() => como(ids.coord, () => db.query("insert into public.formatos_evento (nome) values ('Meetup')")), /row-level security/);
  const [novo] = await como(ids.admin, () => linhas("insert into public.formatos_evento (nome, ordem) values ('Meetup', 9) returning id"), { manter: true });
  await como(ids.coord, () => db.query("update public.formatos_evento set nome = 'X' where id = $1", [novo.id]), { manter: true });
  assert.equal((await linhas("select nome from public.formatos_evento where id = $1", [novo.id]))[0].nome, "Meetup");

  const cafe = await criarEvento(ids.coord, { tipo: "evento", titulo: "Café formato", alcance: "grupos", grupos: [ids.gaspar] });
  await como(ids.coord, () => db.query("update public.eventos set formato_id = $1 where id = $2", [novo.id, cafe]), { manter: true });
  const [ag] = await como(ids.admin, () => linhas("select formato from public.agenda where id = $1", [cafe]));
  assert.equal(ag.formato, "Meetup");
  // Quem não gerencia o evento não muda o formato.
  await como(ids.pom, () => db.query("update public.eventos set formato_id = null where id = $1", [cafe]), { manter: true });
  assert.equal((await linhas("select formato_id from public.eventos where id = $1", [cafe]))[0].formato_id, novo.id);
  // Apagar o formato só tira o formato do evento.
  await como(ids.admin, () => db.query("delete from public.formatos_evento where id = $1", [novo.id]), { manter: true });
  assert.equal((await linhas("select formato_id from public.eventos where id = $1", [cafe]))[0].formato_id, null);
});

await teste("programa 2027: todos leem, só o Admin cadastra, edita e apaga", async () => {
  const objetivos = await como(ids.pom, () => linhas("select titulo from public.programa_itens where secao = 'objetivo' order by ordem"));
  assert.equal(objetivos.length, 5);
  assert.equal(objetivos[0].titulo, "Gerar valor aos embaixadores");
  await falha(() => como(ids.coord, () => db.query("insert into public.programa_itens (secao, titulo) values ('frente', 'Frente do coord')")), /row-level security/);
  await falha(() => como(ids.admin, () => db.query("insert into public.programa_itens (secao, titulo) values ('custo', 'Fora do app')")), /check constraint/);
  const [nova] = await como(ids.admin, () => linhas("insert into public.programa_itens (secao, titulo, ordem) values ('frente', 'Nova frente', 7) returning id, atualizado_em"), { manter: true });
  // Coordenador não edita nem apaga: a RLS ignora a linha.
  await como(ids.coord, () => db.query("update public.programa_itens set titulo = 'X' where id = $1", [nova.id]), { manter: true });
  await como(ids.coord, () => db.query("delete from public.programa_itens where id = $1", [nova.id]), { manter: true });
  assert.equal((await linhas("select titulo from public.programa_itens where id = $1", [nova.id]))[0].titulo, "Nova frente");
  // Admin edita (a seção não muda) e apaga.
  await falha(() => como(ids.admin, () => db.query("update public.programa_itens set secao = 'objetivo' where id = $1", [nova.id])), /permission denied/);
  await como(ids.admin, () => db.query("update public.programa_itens set titulo = 'Frente editada', detalhe = 'a\nb' where id = $1", [nova.id]), { manter: true });
  assert.equal((await linhas("select titulo from public.programa_itens where id = $1", [nova.id]))[0].titulo, "Frente editada");
  await como(ids.admin, () => db.query("delete from public.programa_itens where id = $1", [nova.id]), { manter: true });
  assert.equal((await linhas("select id from public.programa_itens where id = $1", [nova.id])).length, 0);
});

await teste("metas: painel por grupo para todos, só o Admin cadastra e lança o realizado", async () => {
  const ano = new Date().getFullYear();
  const iniciais = await linhas("select titulo, indicador, alvo_padrao from public.metas order by ordem");
  assert.equal(iniciais.length, 9);
  assert.equal(iniciais.find((m) => m.indicador === "presenca_media").alvo_padrao, "70");

  await falha(() => como(ids.coord, () => db.query("insert into public.metas (titulo) values ('Meta do coord')")), /row-level security/);
  const [reun] = await como(ids.admin, () => linhas("insert into public.metas (titulo, indicador, alvo_padrao, ano) values ('Reuniões teste', 'reunioes', 11, $1) returning id", [ano]), { manter: true });
  const [manual] = await como(ids.admin, () => linhas("insert into public.metas (titulo, alvo_padrao, ano) values ('Empresas teste', 5, $1) returning id", [ano]), { manter: true });

  // Só o Admin lança alvo e realizado do grupo.
  await falha(() => como(ids.coord, () => db.query("insert into public.metas_grupos (meta_id, grupo_id, realizado) values ($1, $2, 3)", [manual.id, ids.gaspar])), /row-level security/);
  await como(ids.admin, () => db.query("insert into public.metas_grupos (meta_id, grupo_id, alvo, realizado) values ($1, $2, 8, 3)", [manual.id, ids.gaspar]), { manter: true });

  // Qualquer logado vê o painel inteiro, de todos os grupos.
  const painel = await como(ids.pom, () => linhas("select * from public.painel_metas()"));
  const de = (meta, grupo) => painel.find((r) => r.meta_id === meta && r.grupo_id === grupo);
  assert.ok(Number(de(reun.id, ids.gaspar).realizado) >= 1);
  assert.equal(de(reun.id, ids.gaspar).alvo, "11");
  assert.equal(de(manual.id, ids.gaspar).alvo, "8");
  assert.equal(de(manual.id, ids.gaspar).realizado, "3");
  assert.equal(de(manual.id, ids.pomerode).alvo, "5");
  assert.equal(de(manual.id, ids.pomerode).realizado, null);
  await falha(() => db.query("select * from public.painel_metas()"), /Entre para ver/);

  // Meta desativada sai do painel.
  await como(ids.admin, () => db.query("update public.metas set ativo = false where id = $1", [manual.id]), { manter: true });
  const depois = await como(ids.pom, () => linhas("select * from public.painel_metas() where meta_id = $1", [manual.id]));
  assert.equal(depois.length, 0);
});

await teste("sugestões: todos enviam e veem as próprias, só o Admin vê todas e muda a situação", async () => {
  const [minha] = await como(
    ids.pom,
    () => linhas("insert into public.sugestoes (texto) values ('Modo offline na agenda') returning id, autor_id, situacao"),
    { manter: true },
  );
  assert.equal(minha.autor_id, ids.pom);
  assert.equal(minha.situacao, "nova");
  await como(ids.coord, () => db.query("insert into public.sugestoes (texto) values ('Outra ideia')"), { manter: true });
  // Ninguém envia em nome de outra pessoa nem já marcada como resolvida.
  await falha(
    () => como(ids.pom, () => db.query("insert into public.sugestoes (texto, autor_id) values ('Falsa', $1)", [ids.coord])),
    /permission denied/,
  );
  await falha(
    () => como(ids.pom, () => db.query("insert into public.sugestoes (texto, situacao) values ('Pronta', 'resolvida')")),
    /permission denied/,
  );
  await falha(() => como(ids.pom, () => db.query("insert into public.sugestoes (texto) values ('  ')")), /check constraint/);
  // Cada um vê só as próprias; o Admin vê todas.
  assert.equal((await como(ids.pom, () => linhas("select id from public.sugestoes"))).length, 1);
  assert.equal((await como(ids.coord, () => linhas("select id from public.sugestoes"))).length, 1);
  assert.equal((await como(ids.admin, () => linhas("select id from public.sugestoes"))).length, 2);
  // Só o Admin muda a situação e apaga.
  await como(ids.pom, () => db.query("update public.sugestoes set situacao = 'resolvida' where id = $1", [minha.id]), { manter: true });
  assert.equal((await linhas("select situacao from public.sugestoes where id = $1", [minha.id]))[0].situacao, "nova");
  await falha(
    () => como(ids.admin, () => db.query("update public.sugestoes set texto = 'mudado' where id = $1", [minha.id])),
    /permission denied/,
  );
  await como(ids.admin, () => db.query("update public.sugestoes set situacao = 'lida' where id = $1", [minha.id]), { manter: true });
  assert.equal((await como(ids.pom, () => linhas("select situacao from public.sugestoes where id = $1", [minha.id])))[0].situacao, "lida");
  await como(ids.pom, () => db.query("delete from public.sugestoes where id = $1", [minha.id]), { manter: true });
  assert.equal((await linhas("select id from public.sugestoes where id = $1", [minha.id])).length, 1);
  await como(ids.admin, () => db.query("delete from public.sugestoes where id = $1", [minha.id]), { manter: true });
  assert.equal((await linhas("select id from public.sugestoes where id = $1", [minha.id])).length, 0);
});

await teste("textos do app: todos leem, só o Admin edita o Sobre o app", async () => {
  const [sobre] = await como(ids.pom, () => linhas("select texto from public.textos_app where chave = 'sobre'"));
  assert.match(sobre.texto, /Embaixadores/);
  await como(ids.coord, () => db.query("update public.textos_app set texto = 'mudado' where chave = 'sobre'"), { manter: true });
  assert.match((await linhas("select texto from public.textos_app where chave = 'sobre'"))[0].texto, /Embaixadores/);
  await falha(
    () => como(ids.admin, () => db.query("insert into public.textos_app (chave, texto) values ('outro', 'x')")),
    /permission denied/,
  );
  await como(ids.admin, () => db.query("update public.textos_app set texto = '**Novo**' where chave = 'sobre'"), { manter: true });
  assert.equal((await como(ids.pom, () => linhas("select texto from public.textos_app where chave = 'sobre'")))[0].texto, "**Novo**");
});

// ---------------------------------------------------------------------------
// Reforço de acesso (varredura de 2026-12-23)
// ---------------------------------------------------------------------------

await teste("senha nova: coordenador não alcança quem também está em outro grupo", async () => {
  await db.query("insert into public.convites (email, nome, papel, grupo_id) values ('dois@teste.local', 'Dois', 'embaixador', $1)", [ids.pomerode]);
  const dois = await criarConta("dois@teste.local");
  const pode = async () => (await linhas("select public.posso_redefinir_senha($1) as ok", [dois]))[0].ok;
  await como(ids.coord, async () => {
    assert.equal(await pode(), false);
    await db.query("insert into public.membros_grupo (grupo_id, usuario_id, papel) values ($1, $2, 'embaixador')", [ids.gaspar, dois]);
    assert.equal(await pode(), false, "incluir a pessoa no grupo não pode dar a senha dela");
  });
  assert.equal(await como(ids.admin, pode), true);
});

await teste("pessoa inativa não lê nem grava nada, só a própria linha de perfil", async () => {
  await db.query("insert into public.convites (email, nome, papel) values ('exadmin@teste.local', 'Ex', 'admin')");
  const ex = await criarConta("exadmin@teste.local");
  assert.ok((await como(ex, () => linhas("select usuario_id from public.perfis_contato"))).length > 1);
  await como(ids.admin, () => db.query("select public.definir_ativo($1, false)", [ex]), { manter: true });
  const perfis = await como(ex, () => linhas("select id, ativo from public.perfis"));
  assert.deepEqual(perfis, [{ id: ex, ativo: false }]);
  for (const t of ["perfis_contato", "grupos", "membros_grupo", "eventos", "publicacoes", "tarefas", "metas", "textos_app", "sugestoes"]) {
    assert.equal((await como(ex, () => linhas(`select 1 from public.${t}`))).length, 0, t);
  }
  await falha(() => como(ex, () => db.query("select public.definir_admin($1, true)", [ids.pom])), /Só o Admin/);
  await falha(() => como(ex, () => db.query("insert into public.sugestoes (texto) values ('ainda aqui')")), /row-level security/);
});

await teste("toda tabela tem RLS, trava de conta ativa e nada para anon", async () => {
  const tabelas = await linhas(`
    select c.relname as nome, c.relrowsecurity as rls,
      exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname and p.permissive = 'RESTRICTIVE') as trava,
      has_any_column_privilege('anon', c.oid, 'select, insert, update') or has_table_privilege('anon', c.oid, 'delete, truncate') as anon,
      has_table_privilege('authenticated', c.oid, 'truncate, trigger, references') as sobra
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'`);
  assert.ok(tabelas.length > 20);
  for (const t of tabelas) assert.deepEqual(t, { nome: t.nome, rls: true, trava: true, anon: false, sobra: false });
  // Tabela criada agora nasce sem permissão para ninguém da API.
  await db.exec("begin; create table public.nova (id int)");
  const [nova] = await linhas("select has_table_privilege('authenticated', 'public.nova', 'select') as a, has_table_privilege('anon', 'public.nova', 'select') as b");
  await db.exec("rollback");
  assert.deepEqual(nova, { a: false, b: false });
});

await teste("push só para os serviços dos navegadores", async () => {
  const salvar = (url) => como(ids.pom, () => db.query("select public.salvar_push($1, 'p', 'a')", [url]));
  for (const url of [
    "https://fcm.googleapis.com/fcm/send/x",
    "https://web.push.apple.com/x",
    "https://updates.push.services.mozilla.com/wpush/v2/x",
    "https://wns2-bl2p.notify.windows.com/w/?token=x",
  ]) await salvar(url);
  for (const url of ["https://exemplo.com/x", "https://169.254.169.254/x", "https://web.push.apple.com.exemplo.com/x", "https://exemplo.com/web.push.apple.com/", "https://web.push.apple.com@exemplo.com/"]) {
    await falha(() => salvar(url), /push inválido/);
  }
});

await teste("foto e redes: só endereço do Storage e dos domínios certos", async () => {
  const mudar = (coluna, valor) => como(ids.pom, () => db.query(`update public.perfis set ${coluna} = $1 where id = $2`, [valor, ids.pom]));
  await mudar("foto_url", "https://abc.supabase.co/storage/v1/object/public/avatares/x/foto-1.webp");
  await falha(() => mudar("foto_url", "https://exemplo.com/rastreio.png"), /perfis_foto_do_storage/);
  await falha(() => mudar("instagram", "https://instagram.com.exemplo.com/x"), /perfis_instagram_dominio/);
  await falha(() => mudar("linkedin", "https://exemplo.com/linkedin.com"), /perfis_linkedin_dominio/);
  await mudar("linkedin", "https://www.linkedin.com/in/emb");
});

console.log(`\n${total - falhas} de ${total} testes passaram.`);
if (falhas) process.exit(1);
