import type { Metadata } from "next";

import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { FormularioNovo } from "./formulario";

export const metadata: Metadata = { title: "Novo compromisso" };

/** Novo compromisso: o formulário muda conforme o papel (como no canvas). */
export default async function Novo() {
  const sessao = await carregarSessao();
  if (!sessao) return null;

  const perfil = sessao.ehAdmin ? "admin" : sessao.grupos.some((g) => g.papel === "coordenador") ? "coordenador" : "embaixador";

  let grupos = sessao.grupos.filter((g) => g.papel === "coordenador").map(({ id, nome }) => ({ id, nome }));
  let pessoas: { id: string; nome: string }[] = [];
  if (perfil === "admin") {
    const supabase = await criarClienteSupabase();
    const [{ data: todosGrupos }, { data: todasPessoas }] = await Promise.all([
      supabase.from("grupos").select("id, nome").eq("ativo", true).order("nome"),
      supabase.from("perfis").select("id, nome").neq("id", sessao.usuario).order("nome"),
    ]);
    grupos = todosGrupos ?? [];
    pessoas = (todasPessoas ?? []).filter((p) => p.nome);
  }

  return <FormularioNovo usuario={sessao.usuario} perfil={perfil} grupos={grupos} pessoas={pessoas} />;
}
