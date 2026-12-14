import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

import { supabaseAnonKey, supabaseUrl } from "@/lib/env";


/**
 * Cliente do Supabase para Server Components, Server Actions e Route Handlers.
 * Usa a chave pública e a sessão do usuário: tudo passa pelas políticas RLS.
 */
export async function criarClienteSupabase() {
  // O cliente lê o relógio (validade da sessão): só roda na hora do pedido, nunca no pré-render.
  await connection();
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesParaGravar) {
        try {
          for (const { name, value, options } of cookiesParaGravar) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Chamado de um Server Component, onde não dá para gravar cookie.
          // O proxy já renova a sessão a cada requisição.
        }
      },
    },
  });
}
