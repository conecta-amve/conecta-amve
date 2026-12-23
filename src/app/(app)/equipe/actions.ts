"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { VALORES_HELICE } from "@/lib/embaixadores";
import { normalizarRede } from "@/lib/redes";
import { gerarSenhaTemporaria } from "@/lib/senha";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteSupabase } from "@/lib/supabase/server";

export type Resultado = { ok?: string; erro?: string; senha?: string; para?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function criarGrupo(_anterior: Resultado, formData: FormData): Promise<Resultado> {
  const nome = String(formData.get("nome") ?? "").trim();
  const cidade = String(formData.get("cidade") ?? "").trim() || null;
  if (nome.length < 2) return { erro: "Informe o nome do grupo." };
  const supabase = await criarClienteSupabase();
  // A RLS só deixa o Admin criar grupo.
  const { error } = await supabase.from("grupos").insert({ nome, cidade });
  if (error) return { erro: error.code === "23505" ? "Já existe um grupo com esse nome." : "Não foi possível criar o grupo." };
  revalidatePath("/equipe");
  return { ok: `Grupo ${nome} criado.` };
}

/**
 * Cadastra uma pessoa: grava o convite com o login de quem cadastra (a RLS e o gatilho
 * do banco conferem se pode) e, se a pessoa ainda não tem conta, cria a conta com
 * senha temporária. Quem já tem conta só ganha o papel no grupo.
 */
export async function cadastrarPessoa(_anterior: Resultado, formData: FormData): Promise<Resultado> {
  const nome = String(formData.get("nome") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const papel = String(formData.get("papel") ?? "embaixador");
  const grupo = String(formData.get("grupo") ?? "") || null;

  if (nome.length < 2) return { erro: "Informe o nome." };
  if (!EMAIL.test(email)) return { erro: "Informe um e-mail válido." };
  if (!["admin", "coordenador", "embaixador"].includes(papel)) return { erro: "Papel inválido." };
  if (papel !== "admin" && !grupo) return { erro: "Escolha o grupo." };

  const supabase = await criarClienteSupabase();
  const { data: convite, error } = await supabase
    .from("convites")
    .insert({ nome, email, papel, grupo_id: papel === "admin" ? null : grupo })
    .select("id, aceito_em")
    .single();
  if (error || !convite) {
    if (error?.code === "23505") return { erro: error.message.includes("coordenador") ? error.message : "Essa pessoa já tem um cadastro pendente nesse grupo." };
    if (error?.code === "42501") return { erro: "Você não pode cadastrar essa pessoa com esse papel ou nesse grupo." };
    return { erro: "Não foi possível cadastrar agora." };
  }

  revalidatePath("/equipe");
  if (convite.aceito_em) return { ok: `${nome} já tinha conta e foi incluído(a).` };

  const admin = criarClienteAdmin();
  const senha = gerarSenhaTemporaria();
  const { data: criado, error: erroConta } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (erroConta || !criado.user) {
    await admin.from("convites").delete().eq("id", convite.id);
    return { erro: "Não foi possível criar a conta. Tente de novo." };
  }
  await admin.from("perfis").update({ senha_temporaria: true }).eq("id", criado.user.id);
  return { ok: `${nome} cadastrado(a).`, senha, para: email };
}

/** Gera uma senha temporária nova para quem esqueceu. O banco diz quem pode. */
export async function gerarNovaSenha(_anterior: Resultado, formData: FormData): Promise<Resultado> {
  const usuario = String(formData.get("usuario") ?? "");
  const nome = String(formData.get("nome") ?? "");
  const supabase = await criarClienteSupabase();
  const { data: pode } = await supabase.rpc("posso_redefinir_senha", { usuario });
  if (!pode) return { erro: "Você não pode gerar senha para essa pessoa. Peça ao Admin." };

  const admin = criarClienteAdmin();
  const senha = gerarSenhaTemporaria();
  const { error } = await admin.auth.admin.updateUserById(usuario, { password: senha });
  if (error) return { erro: "Não foi possível gerar a senha agora." };
  await admin.from("perfis").update({ senha_temporaria: true }).eq("id", usuario);

  const { data: contato } = await supabase.from("perfis_contato").select("email").eq("usuario_id", usuario).maybeSingle();
  return { ok: `Senha nova de ${nome}.`, senha, para: contato?.email };
}

/**
 * Ativa ou inativa uma pessoa. O banco confere se quem pede é Admin (definir_ativo);
 * só depois o servidor bloqueia ou libera a conta no Auth.
 */
export async function alternarAtivoPessoa(formData: FormData) {
  const usuario = String(formData.get("id") ?? "");
  const valor = formData.get("valor") === "true";
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.rpc("definir_ativo", { usuario, valor });
  if (error) return;
  await criarClienteAdmin().auth.admin.updateUserById(usuario, { ban_duration: valor ? "none" : "876000h" });
  revalidatePath("/equipe", "layout");
}

/** Ativa ou inativa um grupo. A RLS só deixa o Admin. */
export async function alternarAtivoGrupo(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const valor = formData.get("valor") === "true";
  const supabase = await criarClienteSupabase();
  await supabase.from("grupos").update({ ativo: valor }).eq("id", id);
  revalidatePath("/", "layout");
}

/** Edita nome e cidade/descrição de um grupo (só Admin, pela RLS). */
export async function editarGrupo(_anterior: Resultado, formData: FormData): Promise<Resultado> {
  const id = String(formData.get("id") ?? "");
  const nome = String(formData.get("nome") ?? "").trim();
  const cidade = String(formData.get("cidade") ?? "").trim() || null;
  const descricao = String(formData.get("descricao") ?? "").trim() || null;
  if (nome.length < 2) return { erro: "Informe o nome do grupo." };
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("grupos").update({ nome, cidade, descricao }).eq("id", id).select("id");
  if (error) return { erro: error.code === "23505" ? "Já existe um grupo com esse nome." : "Não foi possível salvar." };
  if (!data?.length) return { erro: "Só o Admin edita grupos." };
  revalidatePath("/", "layout");
  return { ok: "Grupo salvo." };
}


/**
 * Admin edita o perfil completo de uma pessoa. Perfil e contato passam pela RLS (o Admin pode);
 * o e-mail de login só muda pelo servidor, depois de conferir que quem pede é Admin.
 */
export async function editarPessoa(_anterior: Resultado, formData: FormData): Promise<Resultado> {
  const texto = (nome: string) => String(formData.get(nome) ?? "").trim();
  const id = texto("id");
  const nome = texto("nome");
  const email = texto("email").toLowerCase();
  const nascimento = texto("nascimento") || null;
  const helice = texto("helice") || null;
  if (nome.length < 2) return { erro: "Informe o nome." };
  if (!EMAIL.test(email)) return { erro: "Informe um e-mail válido." };
  if (nascimento && !/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return { erro: "Data de nascimento inválida." };
  if (helice && !VALORES_HELICE.includes(helice)) return { erro: "Escolha a hélice." };
  const instagram = normalizarRede(texto("instagram"), "instagram");
  const linkedin = normalizarRede(texto("linkedin"), "linkedin");
  if (instagram === undefined) return { erro: "Instagram: use o @ ou o link do perfil." };
  if (linkedin === undefined) return { erro: "LinkedIn: use o link do perfil (linkedin.com/in/...)." };

  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const { data: eu } = await supabase.from("perfis").select("eh_admin").eq("id", claims?.claims?.sub ?? "").maybeSingle();
  if (!eu?.eh_admin) return { erro: "Só o Admin edita pessoas." };

  const [perfil, contatoSalvo] = await Promise.all([
    supabase
      .from("perfis")
      .update({ nome, instituicao: texto("instituicao") || null, helice, cidade: texto("cidade") || null, instagram, linkedin })
      .eq("id", id),
    supabase.from("perfis_contato").update({ nascimento, telefone: texto("telefone") || null }).eq("usuario_id", id),
  ]);
  if (perfil.error || contatoSalvo.error) return { erro: "Não foi possível salvar. Confira os campos." };

  const { data: contato } = await supabase.from("perfis_contato").select("email").eq("usuario_id", id).maybeSingle();
  if (contato && contato.email !== email) {
    const admin = criarClienteAdmin();
    const { error: erroEmail } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
    if (erroEmail) return { erro: "Dados salvos, mas esse e-mail já está em uso ou é inválido." };
    await admin.from("perfis_contato").update({ email }).eq("usuario_id", id);
  }

  revalidatePath("/", "layout");
  return { ok: "Dados salvos." };
}

/**
 * Exclui a conta de vez (só Admin, nunca a própria). O banco confere com posso_excluir;
 * depois a chave de serviço apaga no Auth e o resto sai em cascata.
 */
export async function excluirPessoa(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const supabase = await criarClienteSupabase();
  const { data: pode } = await supabase.rpc("posso_excluir", { usuario: id });
  if (pode !== true) redirect(`/equipe/pessoa/${id}?erro=excluir`);

  const admin = criarClienteAdmin();
  const { data: fotos } = await admin.storage.from("avatares").list(id);
  if (fotos?.length) await admin.storage.from("avatares").remove(fotos.map((f) => `${id}/${f.name}`));
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) redirect(`/equipe/pessoa/${id}?erro=excluir`);

  revalidatePath("/", "layout");
  redirect("/equipe?aba=pessoa&excluido=1");
}

/** Inclui a pessoa num grupo com um papel. Quem pode é decidido pela RLS. */
export async function incluirNoGrupo(_anterior: Resultado, formData: FormData): Promise<Resultado> {
  const usuario = String(formData.get("usuario") ?? "");
  const grupo = String(formData.get("grupo") ?? "");
  const papel = formData.get("papel") === "coordenador" ? "coordenador" : "embaixador";
  if (!grupo) return { erro: "Escolha o grupo." };
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.from("membros_grupo").insert({ usuario_id: usuario, grupo_id: grupo, papel });
  if (error) {
    if (error.code === "23505") return { erro: error.message.includes("coordenador") ? "Esse grupo já tem coordenador." : "A pessoa já está nesse grupo." };
    return { erro: "Você não pode incluir essa pessoa nesse grupo." };
  }
  revalidatePath("/", "layout");
  return { ok: "Incluída no grupo." };
}

/** Tira a pessoa de um grupo (Admin, ou coordenador para embaixador do seu grupo). */
export async function tirarDoGrupo(formData: FormData) {
  const usuario = String(formData.get("usuario") ?? "");
  const grupo = String(formData.get("grupo") ?? "");
  const supabase = await criarClienteSupabase();
  await supabase.from("membros_grupo").delete().eq("usuario_id", usuario).eq("grupo_id", grupo);
  revalidatePath("/", "layout");
}
