"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { criarClienteSupabase } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SITUACOES = ["nova", "lida", "resolvida"];

/** Qualquer pessoa logada envia. O autor sai de auth.uid() no banco. */
export async function enviarSugestao(formData: FormData) {
  const texto = String(formData.get("texto") ?? "").trim();
  if (texto.length < 3 || texto.length > 2000) redirect("/sugestoes?erro=texto");
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.from("sugestoes").insert({ texto });
  revalidatePath("/sugestoes");
  revalidatePath("/gestao", "layout");
  redirect(error ? "/sugestoes?erro=envio" : "/sugestoes?enviada=1");
}

/** Só o Admin muda a situação (a RLS confere). */
export async function mudarSituacao(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const situacao = String(formData.get("situacao") ?? "");
  if (!UUID.test(id) || !SITUACOES.includes(situacao)) return;
  const supabase = await criarClienteSupabase();
  await supabase.from("sugestoes").update({ situacao }).eq("id", id);
  revalidatePath("/gestao", "layout");
  revalidatePath("/sugestoes");
}

/** Só o Admin apaga (a RLS confere). */
export async function apagarSugestao(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await criarClienteSupabase();
  await supabase.from("sugestoes").delete().eq("id", id);
  revalidatePath("/gestao", "layout");
  revalidatePath("/sugestoes");
}
