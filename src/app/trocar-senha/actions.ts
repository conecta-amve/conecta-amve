"use server";

import { redirect } from "next/navigation";

import { SENHA_MINIMA } from "@/lib/senha";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteSupabase } from "@/lib/supabase/server";

export type EstadoTroca = { erro?: string };

export async function trocarSenha(_anterior: EstadoTroca, formData: FormData): Promise<EstadoTroca> {
  const senha = String(formData.get("senha") ?? "");
  const repetir = String(formData.get("repetir") ?? "");
  if (senha.length < SENHA_MINIMA) return { erro: `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.` };
  if (senha !== repetir) return { erro: "As duas senhas não são iguais." };

  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const usuario = claims?.claims?.sub;
  if (!usuario) redirect("/entrar");

  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) {
    if (error.code === "same_password") return { erro: "Escolha uma senha diferente da temporária." };
    if (error.code === "weak_password") return { erro: "Senha fraca. Misture letras e números." };
    return { erro: "Não foi possível trocar a senha agora. Tente de novo." };
  }

  // A marca de senha temporária só muda pelo servidor (o usuário não tem permissão na coluna).
  await criarClienteAdmin().from("perfis").update({ senha_temporaria: false }).eq("id", usuario);
  redirect("/inicio");
}
