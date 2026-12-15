"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { criarClienteSupabase } from "@/lib/supabase/server";

/** Guarda quais tipos de alerta viram push. Desmarcado = não chega no celular (o alerta continua no app). */
export async function salvarPreferencias(formData: FormData) {
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.rpc("salvar_preferencias_notificacao", {
    mensagem: formData.get("mensagem") === "on",
    reuniao: formData.get("reuniao") === "on",
    evento: formData.get("evento") === "on",
    tarefa: formData.get("tarefa") === "on",
  });
  revalidatePath("/notificacoes");
  redirect(`/notificacoes?salvo=${error ? "erro" : "ok"}`);
}
