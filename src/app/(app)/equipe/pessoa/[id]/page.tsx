import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { IconeVoltar } from "@/components/icones";
import { Interruptor } from "@/components/interruptor";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { alternarAtivoPessoa, tirarDoGrupo } from "../../actions";
import { EditarPessoa, IncluirNoGrupo, NovaSenha } from "../../formularios";

export const metadata: Metadata = { title: "Editar pessoa" };

type Vinculo = { grupo_id: string; papel: string; grupos: { nome: string } | null };

/** Edição de uma pessoa pelo Admin: dados, grupos, senha e ativo. */
export default async function EditarPessoaPagina({ params }: PageProps<"/equipe/pessoa/[id]">) {
  const { id } = await params;
  const sessao = await carregarSessao();
  if (!sessao?.ehAdmin) notFound();

  const supabase = await criarClienteSupabase();
  const [{ data: pessoa }, { data: contato }, { data: vinculos }, { data: grupos }] = await Promise.all([
    supabase.from("perfis").select("id, nome, eh_admin, ativo").eq("id", id).maybeSingle(),
    supabase.from("perfis_contato").select("email").eq("usuario_id", id).maybeSingle(),
    supabase.from("membros_grupo").select("grupo_id, papel, grupos(nome)").eq("usuario_id", id).returns<Vinculo[]>(),
    supabase.from("grupos").select("id, nome").eq("ativo", true).order("nome"),
  ]);
  if (!pessoa) notFound();

  const estou = new Set((vinculos ?? []).map((v) => v.grupo_id));
  const eu = pessoa.id === sessao.usuario;

  return (
    <div className="px-5 pt-4 pb-6">
      <Link href="/equipe?aba=pessoa" className="-ml-1 flex h-11 items-center gap-1 text-sm text-mutado">
        <IconeVoltar className="size-5" /> Pessoas
      </Link>
      <div className="mt-1 flex items-center gap-3 px-2">
        <h1 className="flex-1 text-xl font-bold">{pessoa.nome || "Sem nome"}</h1>
        {eu ? null : <Interruptor acao={alternarAtivoPessoa} id={pessoa.id} ativo={pessoa.ativo} rotulo={pessoa.nome} />}
      </div>
      {pessoa.eh_admin ? <p className="px-2 text-sm text-roxo-claro">Admin</p> : null}

      <section className="mt-5 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
        <EditarPessoa pessoa={{ id: pessoa.id, nome: pessoa.nome, email: contato?.email ?? "" }} />
        {eu ? null : (
          <div className="mt-4 border-t border-borda pt-3">
            <NovaSenha usuario={pessoa.id} nome={pessoa.nome} />
          </div>
        )}
      </section>

      <section className="mt-6">
        <h2 className="px-2 font-corpo text-[17px] font-semibold">Grupos</h2>
        <ul className="mt-2 flex flex-col">
          {(vinculos ?? []).map((v) => (
            <li key={v.grupo_id} className="flex items-center gap-3 border-b border-[#2A2929] px-2 py-3">
              <span className="flex-1 font-medium">{v.grupos?.nome}</span>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${v.papel === "coordenador" ? "bg-roxo" : "bg-[#3A3939]"}`}>
                {v.papel === "coordenador" ? "Coordenador" : "Embaixador"}
              </span>
              <form action={tirarDoGrupo}>
                <input type="hidden" name="usuario" value={pessoa.id} />
                <input type="hidden" name="grupo" value={v.grupo_id} />
                <button type="submit" className="h-9 rounded-lg border border-borda px-3 text-xs font-semibold text-mutado">
                  Tirar
                </button>
              </form>
            </li>
          ))}
          {vinculos?.length ? null : <li className="px-2 py-3 text-sm text-mutado">Ainda não está em nenhum grupo.</li>}
        </ul>
        <div className="mt-4 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
          <IncluirNoGrupo usuario={pessoa.id} grupos={(grupos ?? []).filter((g) => !estou.has(g.id))} />
        </div>
      </section>
    </div>
  );
}
