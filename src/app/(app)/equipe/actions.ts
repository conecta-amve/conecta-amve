"use server";

import { revalidatePath } from "next/cache";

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
  if (!pode) return { erro: "Você não pode gerar senha para essa pessoa." };

  const admin = criarClienteAdmin();
  const senha = gerarSenhaTemporaria();
  const { error } = await admin.auth.admin.updateUserById(usuario, { password: senha });
  if (error) return { erro: "Não foi possível gerar a senha agora." };
  await admin.from("perfis").update({ senha_temporaria: true }).eq("id", usuario);

  const { data: contato } = await supabase.from("perfis_contato").select("email").eq("usuario_id", usuario).maybeSingle();
  return { ok: `Senha nova de ${nome}.`, senha, para: contato?.email };
}
