import type { Metadata } from "next";

import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { FormularioTarefa } from "./formulario";

export const metadata: Metadata = { title: "Nova tarefa" };

type Membro = { usuario_id: string; perfis: { nome: string; ativo: boolean } | null };

/** Embaixador cria para si. Coordenador escolhe pessoas dos seus grupos. Admin escolhe qualquer pessoa. */
export default async function NovaTarefa() {
  const sessao = await carregarSessao();
  if (!sessao) return null;

  const supabase = await criarClienteSupabase();
  let pessoas: { id: string; nome: string }[] = [];
  if (sessao.ehAdmin) {
    const { data } = await supabase.from("perfis").select("id, nome").eq("ativo", true).neq("id", sessao.usuario).order("nome");
    pessoas = (data ?? []).filter((p) => p.nome);
  } else {
    const coordeno = sessao.grupos.filter((g) => g.papel === "coordenador").map((g) => g.id);
    if (coordeno.length) {
      const { data } = await supabase.from("membros_grupo").select("usuario_id, perfis(nome, ativo)").in("grupo_id", coordeno).returns<Membro[]>();
      const vistos = new Map<string, string>();
      for (const m of data ?? []) if (m.usuario_id !== sessao.usuario && m.perfis?.ativo) vistos.set(m.usuario_id, m.perfis.nome);
      pessoas = [...vistos].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    }
  }

  return <FormularioTarefa pessoas={pessoas} />;
}
