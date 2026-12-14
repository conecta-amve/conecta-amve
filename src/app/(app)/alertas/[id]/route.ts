import { type NextRequest, NextResponse } from "next/server";

import { criarClienteSupabase } from "@/lib/supabase/server";

/** Abrir um alerta (na lista ou pelo push): marca como lido e leva até o que ele aponta. */
export async function GET(request: NextRequest, { params }: RouteContext<"/alertas/[id]">) {
  const { id } = await params;
  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("alertas").update({ lido_em: new Date().toISOString() }).eq("id", id).select("link").maybeSingle();
  const link = data?.link?.startsWith("/") && !data.link.startsWith("//") ? data.link : "/alertas";
  return NextResponse.redirect(new URL(link, request.url));
}
