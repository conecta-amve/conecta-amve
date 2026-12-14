"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { criarClienteSupabase } from "@/lib/supabase/server";

const RESPOSTAS = ["vou", "talvez", "nao_vou"];

/** Vou, Talvez ou Não vou. Tocar de novo na mesma resposta desfaz. */
export async function responderPresenca(formData: FormData) {
  const evento = String(formData.get("evento") ?? "");
  const resposta = String(formData.get("resposta") ?? "");
  const atual = String(formData.get("atual") ?? "");
  if (!evento || !RESPOSTAS.includes(resposta)) return;
  const supabase = await criarClienteSupabase();
  await supabase.rpc("responder_presenca", { evento, resposta: resposta === atual ? null : resposta });
  revalidatePath("/", "layout");
}

export type ResultadoEvento = { erro?: string };

const TIPOS = ["reuniao", "evento", "lembrete"];
const ALCANCES = ["pessoal", "publico", "todos", "grupos", "pessoas"];

/** Cria o evento e os destinos de uma vez. Quem pode o quê é conferido no banco. */
export async function criarEvento(_anterior: ResultadoEvento, formData: FormData): Promise<ResultadoEvento> {
  const texto = (nome: string) => String(formData.get(nome) ?? "").trim();
  const tipo = texto("tipo");
  const alcance = texto("alcance");
  const titulo = texto("titulo");
  const data = texto("data");
  const hora = texto("hora");

  if (!TIPOS.includes(tipo)) return { erro: "Escolha o tipo." };
  if (!ALCANCES.includes(alcance)) return { erro: "Escolha para quem é." };
  if (titulo.length < 2) return { erro: "Informe o título." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Informe a data." };
  if (!/^\d{2}:\d{2}$/.test(hora)) return { erro: "Informe a hora." };

  const link = texto("link");
  if (link && !/^https?:\/\//i.test(link)) return { erro: "O link precisa começar com https://" };

  const supabase = await criarClienteSupabase();
  const { error } = await supabase.rpc("criar_evento", {
    tipo,
    titulo,
    inicio: `${data}T${hora}:00-03:00`,
    alcance,
    local: texto("local") || null,
    link_online: link || null,
    descricao: texto("descricao") || null,
    grupos: alcance === "grupos" ? formData.getAll("grupos").map(String) : [],
    pessoas: alcance === "pessoas" ? formData.getAll("pessoas").map(String) : [],
    lembrar_1_dia_antes: formData.get("lembrar") === "on",
  });

  if (error) {
    // As mensagens do banco para regra de acesso já são escritas para a tela.
    if (["42501", "23514"].includes(error.code ?? "")) return { erro: error.message };
    return { erro: "Não foi possível salvar agora." };
  }

  revalidatePath("/", "layout");
  redirect("/agenda");
}

/** Apaga um evento. A RLS só deixa apagar o que a pessoa criou (ou o Admin, o que não é pessoal). */
export async function apagarEvento(formData: FormData) {
  const evento = String(formData.get("evento") ?? "");
  if (!evento) return;
  const supabase = await criarClienteSupabase();
  await supabase.from("eventos").delete().eq("id", evento);
  revalidatePath("/", "layout");
}
