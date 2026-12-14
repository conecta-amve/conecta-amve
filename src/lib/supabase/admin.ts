import "server-only";

import { createClient } from "@supabase/supabase-js";

import { supabaseUrl } from "@/lib/env";

/**
 * Cliente com a chave de serviço: ignora a RLS. Só no servidor e só depois de
 * conferir a permissão de quem pediu com o cliente normal (RLS ou função do banco).
 */
export function criarClienteAdmin() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY nas variáveis do servidor");
  return createClient(supabaseUrl(), chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
