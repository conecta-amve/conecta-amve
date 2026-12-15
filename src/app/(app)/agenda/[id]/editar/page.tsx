import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { apagarEvento } from "@/app/(app)/agenda/actions";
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

export default async function Editar({ params, searchParams }: PageProps<"/agenda/[id]/editar">) {
  const { id } = await params;
  const { erro } = await searchParams;
  const sessao = await carregarSessao();
  const supabase = await criarClienteSupabase();
  const { data: e } = await supabase.from("agenda").select(CAMPOS_AGENDA).eq("id", id).maybeSingle<ItemAgenda>();
  if (!sessao || !e || !e.posso_editar) notFound();

  let paraQuem = PARA_QUEM[e.alcance];
  if (e.alcance === "grupos" && e.grupos.length) {
    const { data: grupos } = await supabase.from("grupos").select("nome").in("id", e.grupos).order("nome");
    paraQuem = (grupos ?? []).map((g) => g.nome).join(", ") || paraQuem;
  }

  // Formatos ativos, mais o atual do evento se ele tiver sido desativado depois.
  const { data: formatos } = await supabase
    .from("formatos_evento")
    .select("id, nome")
    .or(`ativo.eq.true${e.formato_id ? `,id.eq.${e.formato_id}` : ""}`)
    .order("ordem")
    .order("nome");

  const perfil = sessao.ehAdmin ? "admin" : sessao.grupos.some((g) => g.papel === "coordenador") ? "coordenador" : "embaixador";
  const { data, hora } = dataHoraLocal(e.inicio);

  return (
    <>
      <FormularioNovo
        usuario={sessao.usuario}
        perfil={perfil}
        grupos={[]}
        pessoas={[]}
        formatos={formatos ?? []}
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
          formato: e.formato_id ?? "",
          lembrar: e.lembrar_1_dia_antes,
          imagem: e.imagem_url,
          alcance: e.alcance,
          paraQuem,
        }}
      />

      <section className="mx-5 mt-8 mb-10 flex flex-col gap-3 border-t border-borda pt-6">
        <h2 className="text-[13px] font-semibold text-suave">Apagar compromisso</h2>
        <p className="text-sm text-mutado">Some da agenda de todos, junto com as confirmações e o check-in. Não dá para desfazer.</p>
        {erro === "apagar" ? (
          <p role="alert" className="text-sm text-erro">
            Não foi possível apagar. Tente de novo.
          </p>
        ) : null}
        <details className="group">
          <summary className="flex h-12 cursor-pointer list-none items-center justify-center rounded-2xl border border-erro text-[15px] font-semibold text-erro group-open:hidden">
            Apagar compromisso
          </summary>
          <form action={apagarEvento} className="flex flex-col gap-2">
            <input type="hidden" name="evento" value={e.id} />
            <input type="hidden" name="voltar" value="agenda" />
            <p className="text-sm text-texto">Tem certeza? Toque para confirmar.</p>
            <button type="submit" className="h-12 rounded-2xl bg-erro/20 text-[15px] font-semibold text-erro ring-1 ring-erro">
              Sim, apagar
            </button>
          </form>
        </details>
      </section>
    </>
  );
}
