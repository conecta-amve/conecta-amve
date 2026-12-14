import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { FormularioNoticia } from "./formulario";

export const metadata: Metadata = { title: "Nova notícia" };

/** Admin escolhe todos ou grupos; coordenador publica no grupo que coordena. */
export default async function NovaNoticia() {
  const sessao = await carregarSessao();
  if (!sessao?.veEquipe) redirect("/noticias");

  let grupos = sessao.grupos.filter((g) => g.papel === "coordenador").map(({ id, nome }) => ({ id, nome }));
  if (sessao.ehAdmin) {
    const supabase = await criarClienteSupabase();
    const { data } = await supabase.from("grupos").select("id, nome").eq("ativo", true).order("nome");
    grupos = data ?? [];
  }

  return <FormularioNoticia usuario={sessao.usuario} ehAdmin={sessao.ehAdmin} grupos={grupos} />;
}
