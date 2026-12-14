import { NextResponse, type NextRequest } from "next/server";

import { criarClienteSupabase } from "@/lib/supabase/server";

/** Encerra a sessão e volta para o login. Usado quando a pessoa foi inativada. */
export async function GET(request: NextRequest) {
  const supabase = await criarClienteSupabase();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/entrar?inativo=1", request.url));
}
