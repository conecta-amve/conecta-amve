"use server";

import { redirect } from "next/navigation";

import { destinoSeguro } from "@/lib/destino";
import { criarClienteSupabase } from "@/lib/supabase/server";

export type EstadoEntrada = { etapa: "email" | "codigo"; email?: string; erro?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Manda o código por e-mail. Na primeira vez cria a conta, mas o banco
 * só aceita e-mail com convite (gatilho em auth.users).
 */
export async function enviarCodigo(_anterior: EstadoEntrada, formData: FormData): Promise<EstadoEntrada> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) {
    return { etapa: "email", email, erro: "Informe um e-mail válido." };
  }
  const supabase = await criarClienteSupabase();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) {
    if (error.status === 429) {
      return { etapa: "email", email, erro: "Muitos pedidos de código seguidos. Espere alguns minutos e tente de novo." };
    }
    // O gatilho do banco recusa quem não tem convite; o Auth devolve "Database error saving new user".
    if (/database error/i.test(error.message)) {
      return { etapa: "email", email, erro: "Este e-mail não tem convite. Fale com o coordenador do seu grupo." };
    }
    // Falha no envio do e-mail (SMTP) também volta como 500, mas não é falta de convite.
    if (/sending|email|smtp/i.test(error.message)) {
      return { etapa: "email", email, erro: "Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos." };
    }
    return { etapa: "email", email, erro: "Não foi possível enviar o código agora. Tente de novo em instantes." };
  }
  return { etapa: "codigo", email };
}

export async function confirmarCodigo(_anterior: EstadoEntrada, formData: FormData): Promise<EstadoEntrada> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const codigo = String(formData.get("codigo") ?? "").replace(/\D/g, "");
  // O tamanho do código é configuração do Supabase (6 a 10 dígitos).
  if (codigo.length < 6 || codigo.length > 10) {
    return { etapa: "codigo", email, erro: "Confira o código que chegou no e-mail." };
  }
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.auth.verifyOtp({ email, token: codigo, type: "email" });
  if (error || !data.user) {
    if (error?.status === 429) return { etapa: "codigo", email, erro: "Muitas tentativas. Espere alguns minutos." };
    return { etapa: "codigo", email, erro: "Código errado ou vencido. Confira ou peça um novo." };
  }
  redirect(destinoSeguro(formData.get("proximo")) ?? "/inicio");
}

export async function sair() {
  const supabase = await criarClienteSupabase();
  await supabase.auth.signOut();
  redirect("/entrar");
}
