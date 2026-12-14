"use server";

import { revalidatePath } from "next/cache";

import { supabaseUrl } from "@/lib/env";
import { normalizarRede } from "@/lib/redes";
import { criarClienteSupabase } from "@/lib/supabase/server";

export type ResultadoDados = { ok?: string; erro?: string };

const HELICES = ["governo", "academia", "empresa", "sociedade_civil"];

/** Salva os dados do próprio perfil. A RLS só deixa cada um mexer no seu. */
export async function salvarDados(_anterior: ResultadoDados, formData: FormData): Promise<ResultadoDados> {
  const texto = (nome: string) => String(formData.get(nome) ?? "").trim();
  const nome = texto("nome");
  const nascimento = texto("nascimento") || null;
  const helice = texto("helice") || null;
  if (nome.length < 2) return { erro: "Informe o nome completo." };
  if (nascimento && !/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return { erro: "Data de nascimento inválida." };
  if (helice && !HELICES.includes(helice)) return { erro: "Escolha a hélice." };
  const instagram = normalizarRede(texto("instagram"), "instagram");
  const linkedin = normalizarRede(texto("linkedin"), "linkedin");
  if (instagram === undefined) return { erro: "Instagram: use o @ ou o link do perfil." };
  if (linkedin === undefined) return { erro: "LinkedIn: use o link do perfil (linkedin.com/in/...)." };

  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const eu = claims?.claims?.sub;
  if (!eu) return { erro: "Entre de novo." };

  const [perfil, contato] = await Promise.all([
    supabase
      .from("perfis")
      .update({ nome, instituicao: texto("instituicao") || null, helice, cidade: texto("cidade") || null, instagram, linkedin })
      .eq("id", eu),
    supabase.from("perfis_contato").update({ nascimento, telefone: texto("telefone") || null }).eq("usuario_id", eu),
  ]);
  if (perfil.error || contato.error) return { erro: "Não foi possível salvar. Confira os campos." };

  revalidatePath("/", "layout");
  return { ok: "Dados salvos." };
}

/** Grava o endereço da foto que o navegador acabou de enviar para a pasta da pessoa no Storage. */
export async function salvarFoto(caminho: string): Promise<ResultadoDados> {
  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const eu = claims?.claims?.sub;
  if (!eu || !caminho.startsWith(`${eu}/`)) return { erro: "Foto inválida." };

  const url = `${supabaseUrl()}/storage/v1/object/public/avatares/${caminho}`;
  const { error } = await supabase.from("perfis").update({ foto_url: url }).eq("id", eu);
  if (error) return { erro: "Não foi possível salvar a foto." };
  revalidatePath("/", "layout");
  return { ok: "Foto atualizada." };
}
