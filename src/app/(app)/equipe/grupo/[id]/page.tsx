import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { QuadroHelices } from "@/components/helices";
import { IconeVoltar } from "@/components/icones";
import { Interruptor } from "@/components/interruptor";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { alternarAtivoGrupo } from "../../actions";
import { EditarGrupo } from "../../formularios";

export const metadata: Metadata = { title: "Editar grupo" };

type Membro = { usuario_id: string; papel: string; perfis: { nome: string; helice: string | null } | null };

/** Edição de um grupo pelo Admin: dados, ativo e quem está nele. */
export default async function EditarGrupoPagina({ params }: PageProps<"/equipe/grupo/[id]">) {
  const { id } = await params;
  const sessao = await carregarSessao();
  if (!sessao?.ehAdmin) notFound();

  const supabase = await criarClienteSupabase();
  const [{ data: grupo }, { data: membros }] = await Promise.all([
    supabase.from("grupos").select("id, nome, cidade, descricao, ativo").eq("id", id).maybeSingle(),
    supabase.from("membros_grupo").select("usuario_id, papel, perfis(nome, helice)").eq("grupo_id", id).returns<Membro[]>(),
  ]);
  if (!grupo) notFound();

  const ordenados = [...(membros ?? [])].sort((a, b) =>
    a.papel === b.papel ? (a.perfis?.nome ?? "").localeCompare(b.perfis?.nome ?? "", "pt-BR") : a.papel === "coordenador" ? -1 : 1,
  );

  return (
    <div className="px-5 pt-4 pb-6">
      <Link href="/equipe?aba=grupo" className="-ml-1 flex h-11 items-center gap-1 text-sm text-mutado">
        <IconeVoltar className="size-5" /> Grupos
      </Link>
      <div className="mt-1 flex items-center gap-3 px-2">
        <h1 className="flex-1 text-xl font-semibold">{grupo.nome}</h1>
        <Interruptor acao={alternarAtivoGrupo} id={grupo.id} ativo={grupo.ativo} rotulo={grupo.nome} />
      </div>

      <section className="mt-5 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
        <EditarGrupo grupo={grupo} />
      </section>

      <div className="mt-6 px-2">
        <QuadroHelices grupo={grupo.nome} helices={ordenados.map((m) => m.perfis?.helice)} />
      </div>

      <section className="mt-6">
        <h2 className="px-2 font-corpo text-[17px] font-semibold">Membros</h2>
        <ul className="mt-2 flex flex-col">
          {ordenados.map((m) => (
            <li key={m.usuario_id}>
              <Link href={`/equipe/pessoa/${m.usuario_id}`} className="flex items-center gap-3 border-b border-linha px-2 py-3">
                <span className="flex-1 font-medium">{m.perfis?.nome || "Sem nome"}</span>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${m.papel === "coordenador" ? "bg-roxo" : "bg-elevado"}`}>
                  {m.papel === "coordenador" ? "Coordenador" : "Embaixador"}
                </span>
              </Link>
            </li>
          ))}
          {ordenados.length ? null : <li className="px-2 py-3 text-sm text-mutado">Ninguém neste grupo ainda.</li>}
        </ul>
        <p className="mt-3 px-2 text-xs text-mutado">Para incluir alguém, abra a pessoa na aba PESSOA.</p>
      </section>
    </div>
  );
}
