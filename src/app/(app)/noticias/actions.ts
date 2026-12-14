"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { supabaseUrl } from "@/lib/env";
import { criarClienteSupabase } from "@/lib/supabase/server";

export type ResultadoNoticia = { erro?: string };

/** Publica a notícia. A capa já foi enviada pelo navegador para a pasta de quem publica. */
export async function publicarNoticia(_anterior: ResultadoNoticia, formData: FormData): Promise<ResultadoNoticia> {
  const titulo = String(formData.get("titulo") ?? "").trim();
  const texto = String(formData.get("texto") ?? "").trim();
  const alcance = formData.get("alcance") === "todos" ? "todos" : "grupos";
  const capa = String(formData.get("capa") ?? "");
  if (titulo.length < 2) return { erro: "Informe o título." };
  if (!texto) return { erro: "Escreva o texto da notícia." };

  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const eu = claims?.claims?.sub ?? "";
  if (capa && !capa.startsWith(`${eu}/`)) return { erro: "Foto inválida." };

  const { data: id, error } = await supabase.rpc("publicar_noticia", {
    titulo,
    texto,
    alcance,
    capa_url: capa ? `${supabaseUrl()}/storage/v1/object/public/capas/${capa}` : null,
    grupos: alcance === "grupos" ? formData.getAll("grupos").map(String) : [],
  });
  if (error) return { erro: ["42501", "23514"].includes(error.code ?? "") ? error.message : "Não foi possível publicar agora." };

  revalidatePath("/", "layout");
  redirect(`/noticias/${id}`);
}

/** Apaga a notícia. A RLS só deixa o autor e o Admin. */
export async function apagarNoticia(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const supabase = await criarClienteSupabase();
  await supabase.from("publicacoes").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect("/noticias");
}
