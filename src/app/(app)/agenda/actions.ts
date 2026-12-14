"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { dispararPush } from "@/lib/push";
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
const CATEGORIAS = ["conecta_amve", "cib", "ecossistema"];

/** Campos comuns a criar e editar. Devolve erro em texto ou os dados prontos. */
function lerCampos(formData: FormData) {
  const texto = (nome: string) => String(formData.get(nome) ?? "").trim();
  const tipo = texto("tipo");
  const titulo = texto("titulo");
  const data = texto("data");
  const hora = texto("hora");
  const link = texto("link");

  if (!TIPOS.includes(tipo)) return { erro: "Escolha o tipo." } as const;
  if (titulo.length < 2) return { erro: "Informe o título." } as const;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Informe a data." } as const;
  if (!/^\d{2}:\d{2}$/.test(hora)) return { erro: "Informe a hora." } as const;
  if (link && !/^https?:\/\//i.test(link)) return { erro: "O link precisa começar com https://" } as const;

  return {
    campos: {
      tipo,
      titulo,
      inicio: `${data}T${hora}:00-03:00`,
      local: texto("local") || null,
      link_online: link || null,
      descricao: texto("descricao") || null,
      categorias: formData.getAll("categorias").map(String).filter((c) => CATEGORIAS.includes(c)),
      lembrar_1_dia_antes: formData.get("lembrar") === "on",
    },
  } as const;
}

function mensagem(error: { code?: string; message: string }) {
  // As mensagens do banco para regra de acesso já são escritas para a tela.
  return ["42501", "23514"].includes(error.code ?? "") ? error.message : "Não foi possível salvar agora.";
}

/** Cria o evento e os destinos de uma vez. Quem pode o quê é conferido no banco. */
export async function criarEvento(_anterior: ResultadoEvento, formData: FormData): Promise<ResultadoEvento> {
  const lido = lerCampos(formData);
  if ("erro" in lido) return { erro: lido.erro };
  const alcance = String(formData.get("alcance") ?? "");
  if (!ALCANCES.includes(alcance)) return { erro: "Escolha para quem é." };

  const supabase = await criarClienteSupabase();
  const { error } = await supabase.rpc("criar_evento", {
    ...lido.campos,
    alcance,
    grupos: alcance === "grupos" ? formData.getAll("grupos").map(String) : [],
    pessoas: alcance === "pessoas" ? formData.getAll("pessoas").map(String) : [],
  });
  if (error) return { erro: mensagem(error) };

  dispararPush();
  revalidatePath("/", "layout");
  redirect("/agenda");
}

/** Edita um evento. Para quem ele vai não muda depois de criado. A RLS diz quem pode. */
export async function editarEvento(_anterior: ResultadoEvento, formData: FormData): Promise<ResultadoEvento> {
  const id = String(formData.get("id") ?? "");
  const lido = lerCampos(formData);
  if ("erro" in lido) return { erro: lido.erro };

  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("eventos").update(lido.campos).eq("id", id).select("id");
  if (error) return { erro: mensagem(error) };
  if (!data?.length) return { erro: "Você não pode editar este evento." };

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
