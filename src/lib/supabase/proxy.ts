import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { supabaseAnonKey, supabaseUrl } from "@/lib/env";

const ROTA_DE_LOGIN = "/entrar";
const ROTAS_ABERTAS = [ROTA_DE_LOGIN];

/**
 * Renova a sessão do Supabase a cada requisição e manda para o login quem não entrou.
 * A proteção de dados de verdade está no banco (RLS). Isto só evita telas vazias.
 */
export async function atualizarSessao(request: NextRequest) {
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesParaGravar) {
        for (const { name, value } of cookiesParaGravar) {
          request.cookies.set(name, value);
        }
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of cookiesParaGravar) {
          resposta.cookies.set(name, value, options);
        }
      },
    },
  });

  // Não colocar código entre a criação do cliente e esta chamada.
  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;
  const aberta = ROTAS_ABERTAS.some((r) => pathname.startsWith(r));

  if (!logado && !aberta) {
    const url = request.nextUrl.clone();
    url.pathname = ROTA_DE_LOGIN;
    url.search = "";
    if (pathname !== "/") url.searchParams.set("proximo", pathname + search);
    return comCookies(NextResponse.redirect(url), resposta);
  }

  if (logado && pathname === ROTA_DE_LOGIN) {
    const url = request.nextUrl.clone();
    url.pathname = "/inicio";
    url.search = "";
    return comCookies(NextResponse.redirect(url), resposta);
  }

  return resposta;
}

function comCookies(destino: NextResponse, origem: NextResponse) {
  for (const cookie of origem.cookies.getAll()) {
    destino.cookies.set(cookie);
  }
  return destino;
}
