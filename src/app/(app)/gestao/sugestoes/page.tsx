import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { apagarSugestao, mudarSituacao } from "@/app/(app)/sugestoes/actions";
import { carregarSessao } from "@/lib/sessao";
import { COR_SITUACAO, dataSugestao, NOME_SITUACAO, type Situacao } from "@/lib/sugestoes";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sugestões" };

type Sugestao = { id: string; texto: string; situacao: Situacao; criado_em: string; autor: { nome: string } | null };

const FILTROS: { valor: Situacao | "todas"; rotulo: string }[] = [
  { valor: "nova", rotulo: "Novas" },
  { valor: "lida", rotulo: "Lidas" },
  { valor: "resolvida", rotulo: "Resolvidas" },
  { valor: "todas", rotulo: "Todas" },
];

/** Sugestões de melhoria enviadas pelas pessoas. Só o Admin vê esta tela (e a RLS só entrega todas a ele). */
export default async function SugestoesGestao({ searchParams }: PageProps<"/gestao/sugestoes">) {
  const sessao = await carregarSessao();
  if (!sessao?.ehAdmin) redirect("/gestao");
  const { ver } = await searchParams;
  const filtro = FILTROS.some((f) => f.valor === ver) ? (ver as Situacao | "todas") : "nova";

  const supabase = await criarClienteSupabase();
  let consulta = supabase
    .from("sugestoes")
    .select("id, texto, situacao, criado_em, autor:perfis(nome)")
    .order("criado_em", { ascending: false })
    .limit(200);
  if (filtro !== "todas") consulta = consulta.eq("situacao", filtro);
  const { data } = await consulta.returns<Sugestao[]>();
  const lista = data ?? [];

  return (
    <div className="px-5 pt-6">
      <Link href="/gestao" className="px-2 text-xs text-mutado">
        ‹ Gestão
      </Link>
      <h1 className="px-2 pt-2 text-xl font-semibold">Sugestões</h1>
      <p className="px-2 pt-1 text-sm text-mutado">
        Ideias de melhoria que as pessoas enviaram pelo app. Quem enviou vê a situação: nova, lida ou resolvida.
      </p>

      <nav aria-label="Situação" className="mt-4 flex flex-wrap gap-2 px-2">
        {FILTROS.map((f) => (
          <Link
            key={f.valor}
            href={`/gestao/sugestoes?ver=${f.valor}`}
            className={`h-9 rounded-full border px-4 font-titulo text-xs leading-[34px] font-semibold ${filtro === f.valor ? "border-texto bg-texto text-fundo" : "border-borda"}`}
          >
            {f.rotulo}
          </Link>
        ))}
      </nav>

      <ul className="mt-4 flex flex-col gap-2.5 md:grid md:grid-cols-2 md:items-start">
        {lista.map((s) => (
          <li key={s.id} className="rounded-xl border border-borda bg-superficie p-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-mutado">
              <span className="truncate">
                {s.autor?.nome || "Pessoa removida"} · {dataSugestao(s.criado_em)}
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${COR_SITUACAO[s.situacao]}`}>
                {NOME_SITUACAO[s.situacao]}
              </span>
            </div>
            <p className="text-sm whitespace-pre-line">{s.texto}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["nova", "lida", "resolvida"] as const)
                .filter((x) => x !== s.situacao)
                .map((x) => (
                  <form key={x} action={mudarSituacao}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="situacao" value={x} />
                    <button type="submit" className="h-9 rounded-lg border border-borda px-3 text-xs font-semibold">
                      {x === "nova" ? "Voltar para nova" : x === "lida" ? "Marcar como lida" : "Resolvida"}
                    </button>
                  </form>
                ))}
              <details className="group">
                <summary className="flex h-9 cursor-pointer list-none items-center rounded-lg border border-borda px-3 text-xs font-semibold text-mutado group-open:hidden">
                  Apagar
                </summary>
                <form action={apagarSugestao}>
                  <input type="hidden" name="id" value={s.id} />
                  <button type="submit" className="h-9 rounded-lg bg-erro/20 px-3 text-xs font-semibold text-erro ring-1 ring-erro">
                    Confirmar
                  </button>
                </form>
              </details>
            </div>
          </li>
        ))}
        {lista.length ? null : <li className="mt-6 text-center text-sm text-mutado md:col-span-2">Nenhuma sugestão aqui.</li>}
      </ul>
    </div>
  );
}
