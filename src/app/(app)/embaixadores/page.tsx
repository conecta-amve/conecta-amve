import type { Metadata } from "next";
import Link from "next/link";

import { Avatar } from "@/components/avatar";
import type { GrupoDaPessoa } from "@/lib/embaixadores";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Embaixadores" };

type Pessoa = { id: string; nome: string; foto_url: string | null; instituicao: string | null; membros_grupo: GrupoDaPessoa[] };

/** Todos os embaixadores ativos (quem está em pelo menos um grupo ativo), com foto, instituição e grupos. */
export default async function Embaixadores({ searchParams }: PageProps<"/embaixadores">) {
  const { busca: pedida } = await searchParams;
  const busca = typeof pedida === "string" ? pedida.trim().toLowerCase() : "";

  const supabase = await criarClienteSupabase();
  const { data } = await supabase
    .from("perfis")
    .select("id, nome, foto_url, instituicao, membros_grupo(papel, grupos(id, nome, ativo))")
    .eq("ativo", true)
    .order("nome")
    .returns<Pessoa[]>();

  const pessoas = (data ?? [])
    .map((p) => ({ ...p, grupos: p.membros_grupo.filter((m) => m.grupos?.ativo).map((m) => ({ nome: m.grupos!.nome, papel: m.papel })) }))
    .filter((p) => p.nome.trim() && p.grupos.length)
    .filter((p) => !busca || `${p.nome} ${p.instituicao ?? ""} ${p.grupos.map((g) => g.nome).join(" ")}`.toLowerCase().includes(busca));

  return (
    <div className="px-6 pt-6">
      <h1 className="text-xl font-semibold">Embaixadores</h1>
      <form className="mt-4">
        <input
          name="busca"
          type="search"
          defaultValue={busca}
          placeholder="Buscar por nome, instituição ou grupo"
          aria-label="Buscar"
          className="h-11 w-full min-w-0 rounded-xl bg-superficie px-4 text-base text-texto ring-1 ring-borda outline-none ring-inset placeholder:text-mutado focus:ring-roxo-claro"
        />
      </form>
      <p className="mt-3 text-xs text-mutado">{pessoas.length === 1 ? "1 pessoa" : `${pessoas.length} pessoas`}</p>

      <ul className="mt-1 flex flex-col divide-y divide-borda md:grid md:grid-cols-2 md:gap-x-8 md:divide-y-0">
        {pessoas.map((p) => (
          <li key={p.id} className="md:border-b md:border-borda">
            <Link href={`/embaixadores/${p.id}`} className="flex items-center gap-3 py-3">
              <Avatar nome={p.nome} foto={p.foto_url} tamanho="p" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-corpo text-[16px] font-semibold">{p.nome}</p>
                {p.instituicao ? <p className="truncate text-sm text-mutado">{p.instituicao}</p> : null}
                <p className="mt-0.5 flex flex-wrap gap-1">
                  {p.grupos.map((g) => (
                    <span key={g.nome} className="rounded-full bg-linha px-2 py-0.5 text-[11px] font-semibold text-roxo-claro">
                      {g.nome}
                      {g.papel === "coordenador" ? " · coord." : ""}
                    </span>
                  ))}
                </p>
              </div>
            </Link>
          </li>
        ))}
        {pessoas.length ? null : <li className="mt-6 text-center text-sm text-mutado md:col-span-2 md:border-0">{busca ? "Ninguém encontrado." : "Nenhum embaixador ainda."}</li>}
      </ul>
    </div>
  );
}
