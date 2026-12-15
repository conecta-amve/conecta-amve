"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { VALORES_INDICADOR, type Indicador } from "@/lib/metas";
import { criarClienteSupabase } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function voltar(ancora: string, erro?: string): never {
  revalidatePath("/metas");
  revalidatePath("/gestao/metas");
  const p = new URLSearchParams();
  if (erro) p.set("erro", erro);
  redirect(`/gestao/metas?${p.toString()}${ancora ? `#${ancora}` : ""}`);
}

/** Número opcional: vazio vira null; aceita vírgula. Devolve undefined quando é inválido. */
function lerNumero(valor: FormDataEntryValue | null) {
  const texto = String(valor ?? "")
    .trim()
    .replace(",", ".");
  if (!texto) return null;
  const n = Number(texto);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? n : undefined;
}

function lerMeta(formData: FormData) {
  const titulo = String(formData.get("titulo") ?? "")
    .trim()
    .replace(/\s+/g, " ");
  const indicador = String(formData.get("indicador") ?? "manual") as Indicador;
  const item = String(formData.get("item") ?? "");
  const formato = String(formData.get("formato") ?? "");
  const alvo = lerNumero(formData.get("alvo"));
  const ordem = Number(formData.get("ordem") ?? 0);
  const ano = Number(formData.get("ano") ?? 2027);
  if (titulo.length < 2 || titulo.length > 160) return { erro: "O título precisa ter de 2 a 160 letras." };
  if (!VALORES_INDICADOR.includes(indicador)) return { erro: "Escolha como a meta é contada." };
  if (indicador === "eventos_formato" && !UUID.test(formato)) return { erro: "Escolha o formato de evento que a meta conta." };
  if (alvo === undefined) return { erro: "O alvo precisa ser um número." };
  if (!Number.isInteger(ano) || ano < 2026 || ano > 2100) return { erro: "Ano inválido." };
  return {
    campos: {
      titulo,
      indicador,
      item_id: UUID.test(item) ? item : null,
      formato_id: indicador === "eventos_formato" ? formato : null,
      alvo_padrao: alvo,
      ordem: Number.isInteger(ordem) && ordem >= 0 && ordem <= 999 ? ordem : 0,
      ano,
      ativo: formData.get("ativo") !== null,
    },
  };
}

const mensagem = (codigo?: string) => (codigo === "42501" ? "Só o Admin edita as metas." : "Não foi possível salvar agora.");

/** Metas: só o Admin cadastra e lança. Quem decide é a RLS. */
export async function criarMeta(formData: FormData) {
  const lido = lerMeta(formData);
  if (!lido.campos) voltar("nova", lido.erro);
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("metas").insert(lido.campos).select("id").single();
  voltar(data ? `m-${data.id}` : "nova", error ? mensagem(error.code) : undefined);
}

export async function salvarMeta(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) voltar("", "Meta inválida.");
  const lido = lerMeta(formData);
  if (!lido.campos) voltar(`m-${id}`, lido.erro);
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("metas").update(lido.campos).eq("id", id).select("id");
  voltar(`m-${id}`, error ? mensagem(error.code) : data?.length ? undefined : mensagem("42501"));
}

export async function apagarMeta(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) voltar("", "Meta inválida.");
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.from("metas").delete().eq("id", id).select("id");
  voltar("", error ? mensagem(error.code) : data?.length ? undefined : mensagem("42501"));
}

/** Alvo de cada grupo (vazio = usa o padrão) e realizado das metas manuais. */
export async function salvarGrupos(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) voltar("", "Meta inválida.");
  const grupos = formData.getAll("grupo").map(String).filter((g) => UUID.test(g));
  const manter: { meta_id: string; grupo_id: string; alvo: number | null; realizado: number | null }[] = [];
  const limpar: string[] = [];
  for (const g of grupos) {
    const alvo = lerNumero(formData.get(`alvo-${g}`));
    const realizado = lerNumero(formData.get(`realizado-${g}`));
    if (alvo === undefined || realizado === undefined) voltar(`m-${id}`, "Use só números nos grupos.");
    if (alvo === null && realizado === null) limpar.push(g);
    else manter.push({ meta_id: id, grupo_id: g, alvo, realizado });
  }
  const supabase = await criarClienteSupabase();
  if (manter.length) {
    const { error } = await supabase.from("metas_grupos").upsert(manter);
    if (error) voltar(`m-${id}`, mensagem(error.code));
  }
  if (limpar.length) {
    const { error } = await supabase.from("metas_grupos").delete().eq("meta_id", id).in("grupo_id", limpar);
    if (error) voltar(`m-${id}`, mensagem(error.code));
  }
  voltar(`m-${id}`);
}
