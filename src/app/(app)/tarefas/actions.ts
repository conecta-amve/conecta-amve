"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { dispararPush } from "@/lib/push";
import { criarClienteSupabase } from "@/lib/supabase/server";

export type ResultadoTarefa = { erro?: string };

const PRIORIDADES = ["baixa", "media", "alta"];

/** Cria a tarefa. Quem pode passar para quem é conferido no banco. */
export async function criarTarefa(_anterior: ResultadoTarefa, formData: FormData): Promise<ResultadoTarefa> {
  const titulo = String(formData.get("titulo") ?? "").trim();
  const prioridade = String(formData.get("prioridade") ?? "media");
  const entrega = String(formData.get("entrega") ?? "") || null;
  const descricao = String(formData.get("descricao") ?? "").trim() || null;
  if (titulo.length < 2) return { erro: "Informe a tarefa." };
  if (!PRIORIDADES.includes(prioridade)) return { erro: "Escolha a prioridade." };
  if (entrega && !/^\d{4}-\d{2}-\d{2}$/.test(entrega)) return { erro: "Data de entrega inválida." };

  const supabase = await criarClienteSupabase();
  const { error } = await supabase.rpc("criar_tarefa", {
    titulo,
    prioridade,
    entrega,
    descricao,
    responsaveis: formData.getAll("responsaveis").map(String),
  });
  if (error) return { erro: error.code === "42501" ? error.message : "Não foi possível salvar agora." };

  dispararPush();

  revalidatePath("/", "layout");
  redirect(formData.getAll("responsaveis").length ? "/tarefas?aba=passei" : "/tarefas");
}

/** O responsável marca como concluída e deixa o comentário. */
export async function atualizarMinhaTarefa(formData: FormData) {
  const tarefa = String(formData.get("tarefa") ?? "");
  const supabase = await criarClienteSupabase();
  await supabase.rpc("atualizar_minha_tarefa", {
    tarefa,
    concluida: formData.get("concluida") === "on",
    comentario: String(formData.get("comentario") ?? ""),
  });
  revalidatePath("/", "layout");
}

/** Apaga a tarefa. A RLS só deixa quem criou e o Admin. */
export async function apagarTarefa(formData: FormData) {
  const tarefa = String(formData.get("tarefa") ?? "");
  const supabase = await criarClienteSupabase();
  await supabase.from("tarefas").delete().eq("id", tarefa);
  revalidatePath("/", "layout");
}
