import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FormularioNovo } from "@/app/(app)/agenda/novo/formulario";
import { CAMPOS_AGENDA, dataHoraLocal, type ItemAgenda } from "@/lib/eventos";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar compromisso" };

const PARA_QUEM: Record<string, string> = {
  pessoal: "Só você",
  publico: "Público",
  todos: "Todos",
  grupos: "Grupos",
  pessoas: "Pessoas escolhidas",
};

export default async function Editar({ params }: PageProps<"/agenda/[id]/editar">) {
  const { id } = await params;
  const sessao = await carregarSessao();
  const supabase = await criarClienteSupabase();
  const { data: e } = await supabase.from("agenda").select(CAMPOS_AGENDA).eq("id", id).maybeSingle<ItemAgenda>();
  if (!sessao || !e || !e.posso_editar) notFound();

  let paraQuem = PARA_QUEM[e.alcance];
  if (e.alcance === "grupos" && e.grupos.length) {
    const { data: grupos } = await supabase.from("grupos").select("nome").in("id", e.grupos).order("nome");
    paraQuem = (grupos ?? []).map((g) => g.nome).join(", ") || paraQuem;
  }

  const perfil = sessao.ehAdmin ? "admin" : sessao.grupos.some((g) => g.papel === "coordenador") ? "coordenador" : "embaixador";
  const { data, hora } = dataHoraLocal(e.inicio);

  return (
    <FormularioNovo
      usuario={sessao.usuario}
      perfil={perfil}
      grupos={[]}
      pessoas={[]}
      evento={{
        id: e.id,
        tipo: e.tipo,
        titulo: e.titulo,
        data,
        hora,
        local: e.local ?? "",
        link: e.link_online ?? "",
        descricao: e.descricao ?? "",
        categorias: e.categorias,
        lembrar: e.lembrar_1_dia_antes,
        imagem: e.imagem_url,
        alcance: e.alcance,
        paraQuem,
      }}
    />
  );
}
