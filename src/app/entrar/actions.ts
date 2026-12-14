"use server";

import { redirect } from "next/navigation";

import { destinoSeguro } from "@/lib/destino";
import { criarClienteSupabase } from "@/lib/supabase/server";

export type EstadoEntrada = { email?: string; erro?: string };

/** Entra com e-mail e senha. A conta é criada pelo Admin ou coordenador, com senha temporária. */
export async function entrar(_anterior: EstadoEntrada, formData: FormData): Promise<EstadoEntrada> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  if (!email || !senha) return { email, erro: "Preencha e-mail e senha." };

  const supabase = await criarClienteSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) {
    if (error.code === "user_banned") return { email, erro: "Seu acesso está inativo. Fale com a coordenação do programa." };
    if (error.status === 429) return { email, erro: "Muitas tentativas. Espere alguns minutos e tente de novo." };
    return { email, erro: "E-mail ou senha não conferem." };
  }
  redirect(destinoSeguro(formData.get("proximo")) ?? "/inicio");
}

export async function sair() {
  const supabase = await criarClienteSupabase();
  await supabase.auth.signOut();
  redirect("/entrar");
}
