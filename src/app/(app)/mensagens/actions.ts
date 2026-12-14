"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { dispararPush } from "@/lib/push";
import { criarClienteSupabase } from "@/lib/supabase/server";

/** Abre (ou acha) a conversa direta com a pessoa escolhida. */
export async function abrirConversa(formData: FormData) {
  const outro = String(formData.get("pessoa") ?? "");
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.rpc("abrir_conversa", { outro });
  if (error || !data) redirect("/mensagens/nova?erro=1");
  redirect(`/mensagens/${data}`);
}

/** Envia a mensagem. Quem pode escrever na conversa é conferido pela RLS. */
export async function enviarMensagem(formData: FormData) {
  const conversa = String(formData.get("conversa") ?? "");
  const texto = String(formData.get("texto") ?? "").trim();
  if (!texto) return;
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.from("mensagens").insert({ conversa_id: conversa, texto: texto.slice(0, 4000) });
  if (!error) dispararPush();
  await supabase.rpc("marcar_lida", { conversa });
  revalidatePath("/", "layout");
}
