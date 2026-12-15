"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { supabaseUrl } from "@/lib/env";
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
  const formato = texto("formato");

  if (!TIPOS.includes(tipo)) return { erro: "Escolha o tipo." } as const;
  if (titulo.length < 2) return { erro: "Informe o título." } as const;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Informe a data." } as const;
  if (!/^\d{2}:\d{2}$/.test(hora)) return { erro: "Informe a hora." } as const;
  if (link && !/^https?:\/\//i.test(link)) return { erro: "O link precisa começar com https://" } as const;
  if (formato && !/^[0-9a-f-]{36}$/i.test(formato)) return { erro: "Escolha o formato." } as const;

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
    formato_id: formato || null,
  } as const;
}

/**
 * Imagem enviada pelo navegador para a pasta da própria pessoa no bucket "eventos".
 * undefined: não mexe; null: tira a imagem; texto: URL pública da nova.
 */
async function lerImagem(formData: FormData, supabase: Awaited<ReturnType<typeof criarClienteSupabase>>) {
  if (formData.get("remover_imagem") === "1") return { url: null } as const;
  const caminho = String(formData.get("imagem") ?? "");
  if (!caminho) return { url: undefined } as const;
  const { data } = await supabase.auth.getClaims();
  const eu = data?.claims?.sub;
  if (!eu || !caminho.startsWith(`${eu}/`) || caminho.includes("..")) return { erro: "Imagem inválida." } as const;
  return { url: `${supabaseUrl()}/storage/v1/object/public/eventos/${caminho}` } as const;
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
  const imagem = await lerImagem(formData, supabase);
  if ("erro" in imagem) return { erro: imagem.erro };
  const { data: novo, error } = await supabase.rpc("criar_evento", {
    ...lido.campos,
    alcance,
    grupos: alcance === "grupos" ? formData.getAll("grupos").map(String) : [],
    pessoas: alcance === "pessoas" ? formData.getAll("pessoas").map(String) : [],
  });
  if (error) return { erro: mensagem(error) };
  // Imagem e formato entram logo depois de criar (mesma regra de editar o evento).
  const extras = { ...(imagem.url ? { imagem_url: imagem.url } : {}), ...(lido.formato_id ? { formato_id: lido.formato_id } : {}) };
  if (novo && Object.keys(extras).length) await supabase.from("eventos").update(extras).eq("id", novo);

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
  const imagem = await lerImagem(formData, supabase);
  if ("erro" in imagem) return { erro: imagem.erro };
  const base = { ...lido.campos, formato_id: lido.formato_id };
  const campos = imagem.url === undefined ? base : { ...base, imagem_url: imagem.url };
  const { data, error } = await supabase.from("eventos").update(campos).eq("id", id).select("id");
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
  const { error } = await supabase.from("eventos").delete().eq("id", evento);
  revalidatePath("/", "layout");
  // Chamado da tela Editar: o evento não existe mais, então volta para a Agenda.
  if (formData.get("voltar") === "agenda") redirect(error ? `/agenda/${evento}/editar?erro=apagar` : "/agenda");
}

const SITUACOES = ["presente", "ausente", "justificado"];

/** Renova o alerta do evento para quem ainda não respondeu. A função do banco diz quem pode. */
export async function cobrarResposta(formData: FormData) {
  const evento = String(formData.get("evento") ?? "");
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.rpc("cobrar_resposta", { evento });
  if (!error) dispararPush();
  redirect(`/agenda/${evento}?aba=confirmacoes&cobrados=${error ? "erro" : Number(data ?? 0)}`);
}

/** Check-in no dia: presente, ausente ou justificado. Tocar de novo na mesma situação desfaz. */
export async function registrarCheckin(formData: FormData) {
  const evento = String(formData.get("evento") ?? "");
  const usuario = String(formData.get("usuario") ?? "");
  const situacao = String(formData.get("situacao") ?? "");
  const atual = String(formData.get("atual") ?? "");
  if (!evento || !usuario || !SITUACOES.includes(situacao)) return;
  const supabase = await criarClienteSupabase();
  await supabase.rpc("registrar_checkin", { evento, usuario, situacao: situacao === atual ? null : situacao });
  revalidatePath(`/agenda/${evento}`);
}
