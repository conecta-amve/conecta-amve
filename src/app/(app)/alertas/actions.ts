"use server";

import { revalidatePath } from "next/cache";

import { criarClienteSupabase } from "@/lib/supabase/server";

/** Marca todos os meus alertas como lidos. A RLS só deixa mexer nos próprios. */
export async function marcarTodosLidos() {
  const supabase = await criarClienteSupabase();
  await supabase.from("alertas").update({ lido_em: new Date().toISOString() }).is("lido_em", null);
  revalidatePath("/", "layout");
}

/** Guarda a assinatura de push deste aparelho para quem está logado. */
export async function salvarPush(assinatura: { endpoint: string; p256dh: string; auth: string }) {
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.rpc("salvar_push", assinatura);
  return { ok: !error };
}

/** Tira a assinatura deste aparelho (a pessoa desligou as notificações). */
export async function removerPush(endpoint: string) {
  const supabase = await criarClienteSupabase();
  await supabase.from("push_assinaturas").delete().eq("endpoint", endpoint);
}
