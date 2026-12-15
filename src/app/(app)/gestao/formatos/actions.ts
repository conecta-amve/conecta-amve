"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { criarClienteSupabase } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function voltar(erro?: string): never {
  revalidatePath("/gestao/formatos");
  revalidatePath("/agenda");
  redirect(erro ? `/gestao/formatos?erro=${encodeURIComponent(erro)}` : "/gestao/formatos");
}

function lerNome(formData: FormData) {
  return String(formData.get("nome") ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

function lerOrdem(formData: FormData) {
  const ordem = Number(formData.get("ordem") ?? 0);
  return Number.isInteger(ordem) && ordem >= 0 && ordem <= 999 ? ordem : 0;
}

function mensagem(codigo?: string) {
  if (codigo === "23505") return "Já existe um formato com esse nome.";
  if (codigo === "42501") return "Só o Admin cadastra formatos.";
  return "Não foi possível salvar agora.";
}

/** Formatos de evento: só o Admin cadastra. Quem decide é a RLS. */
export async function criarFormato(formData: FormData) {
  const nome = lerNome(formData);
  if (nome.length < 2 || nome.length > 60) voltar("O nome precisa ter de 2 a 60 letras.");
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.from("formatos_evento").insert({ nome, ordem: lerOrdem(formData) });
  voltar(error ? mensagem(error.code) : undefined);
}

export async function salvarFormato(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const nome = lerNome(formData);
  if (!UUID.test(id)) voltar("Formato inválido.");
  if (nome.length < 2 || nome.length > 60) voltar("O nome precisa ter de 2 a 60 letras.");
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("formatos_evento").update({ nome, ordem: lerOrdem(formData) }).eq("id", id).select("id");
  voltar(error ? mensagem(error.code) : data?.length ? undefined : mensagem("42501"));
}

export async function ativarFormato(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) voltar("Formato inválido.");
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase
    .from("formatos_evento")
    .update({ ativo: formData.get("valor") === "true" })
    .eq("id", id)
    .select("id");
  voltar(error ? mensagem(error.code) : data?.length ? undefined : mensagem("42501"));
}

/** Apagar tira o formato dos eventos que o usavam (ficam sem formato). Para só esconder, use Inativo. */
export async function apagarFormato(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) voltar("Formato inválido.");
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("formatos_evento").delete().eq("id", id).select("id");
  voltar(error ? mensagem(error.code) : data?.length ? undefined : mensagem("42501"));
}
