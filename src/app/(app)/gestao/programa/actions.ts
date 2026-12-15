"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { VALORES_SECAO, type SecaoPrograma } from "@/lib/programa";
import { criarClienteSupabase } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function voltar(secao: string, erro?: string): never {
  revalidatePath("/programa");
  revalidatePath("/gestao/programa");
  const p = new URLSearchParams();
  if (erro) p.set("erro", erro);
  redirect(`/gestao/programa?${p.toString()}#${secao}`);
}

function lerCampos(formData: FormData) {
  const titulo = String(formData.get("titulo") ?? "")
    .trim()
    .replace(/\s+/g, " ");
  const rotulo = String(formData.get("rotulo") ?? "").trim() || null;
  const detalhe =
    String(formData.get("detalhe") ?? "")
      .replace(/\r\n/g, "\n")
      .trim() || null;
  const ordem = Number(formData.get("ordem") ?? 0);
  return { titulo, rotulo, detalhe, ordem: Number.isInteger(ordem) && ordem >= 0 && ordem <= 999 ? ordem : 0 };
}

function conferir(c: ReturnType<typeof lerCampos>) {
  if (c.titulo.length < 2 || c.titulo.length > 200) return "O título precisa ter de 2 a 200 letras.";
  if (c.rotulo && c.rotulo.length > 40) return "A etiqueta tem no máximo 40 letras.";
  if (c.detalhe && c.detalhe.length > 2000) return "O texto tem no máximo 2.000 letras.";
}

const mensagem = (codigo?: string) => (codigo === "42501" ? "Só o Admin edita o Programa." : "Não foi possível salvar agora.");

/** Programa 2027: só o Admin cadastra, edita e apaga. Quem decide é a RLS. */
export async function criarItem(formData: FormData) {
  const secao = String(formData.get("secao") ?? "") as SecaoPrograma;
  if (!VALORES_SECAO.includes(secao)) voltar("", "Seção inválida.");
  const campos = lerCampos(formData);
  const erro = conferir(campos);
  if (erro) voltar(secao, erro);
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.from("programa_itens").insert({ secao, ...campos });
  voltar(secao, error ? mensagem(error.code) : undefined);
}

export async function salvarItem(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const secao = String(formData.get("secao") ?? "");
  if (!UUID.test(id)) voltar(secao, "Item inválido.");
  const campos = lerCampos(formData);
  const erro = conferir(campos);
  if (erro) voltar(secao, erro);
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("programa_itens").update(campos).eq("id", id).select("id");
  voltar(secao, error ? mensagem(error.code) : data?.length ? undefined : mensagem("42501"));
}

export async function apagarItem(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const secao = String(formData.get("secao") ?? "");
  if (!UUID.test(id)) voltar(secao, "Item inválido.");
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("programa_itens").delete().eq("id", id).select("id");
  voltar(secao, error ? mensagem(error.code) : data?.length ? undefined : mensagem("42501"));
}
