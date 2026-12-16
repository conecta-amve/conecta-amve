"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { criarClienteSupabase } from "@/lib/supabase/server";

/** Só o Admin grava (a RLS confere). */
export async function salvarSobre(formData: FormData) {
  const texto = String(formData.get("texto") ?? "").slice(0, 20000);
  const supabase = await criarClienteSupabase();
  const { error } = await supabase
    .from("textos_app")
    .update({ texto, atualizado_em: new Date().toISOString(), atualizado_por: (await supabase.auth.getUser()).data.user?.id })
    .eq("chave", "sobre");
  revalidatePath("/sobre");
  redirect(error ? "/gestao/sobre?erro=1" : "/gestao/sobre?salvo=1");
}
