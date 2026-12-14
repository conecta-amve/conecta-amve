"use client";

import { createBrowserClient } from "@supabase/ssr";

import { supabaseAnonKey, supabaseUrl } from "@/lib/env";


/**
 * Cliente do Supabase no navegador, com a sessão do usuário (cookies).
 * Usado só onde o navegador precisa falar direto com o Supabase, como no envio
 * de imagens ao Storage. Tudo passa pelas políticas RLS.
 *
 * Não renova o login sozinho em segundo plano: quem renova é o servidor (proxy), a
 * cada página aberta, e grava o cookie com validade longa. Renovar também aqui
 * criava duas renovações disputando o mesmo login, e o cookie gravado por script
 * dura no máximo 7 dias no iPhone. As duas coisas derrubavam o login.
 */
export function criarClienteNavegador() {
  return createBrowserClient(supabaseUrl(), supabaseAnonKey(), {
    auth: { autoRefreshToken: false },
  });
}
