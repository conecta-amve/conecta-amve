import type { Metadata } from "next";
import Link from "next/link";

import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { formatarEntrega, NOME_PRIORIDADE, type Prioridade } from "@/lib/tarefas";
import { apagarTarefa, atualizarMinhaTarefa } from "./actions";

export const metadata: Metadata = { title: "Tarefas" };

type Responsavel = { usuario_id: string; comentario: string | null; concluida_em: string | null; perfis: { nome: string } | null };
type Tarefa = {
  id: string;
  titulo: string;
  descricao: string | null;
  prioridade: Prioridade;
  entrega: string | null;
  criado_por: string | null;
  criado_em: string;
  tarefas_responsaveis: Responsavel[];
};

const COR: Record<Prioridade, string> = { alta: "bg-erro/25 text-erro", media: "bg-roxo", baixa: "bg-elevado" };
const ABA = "h-10 flex-1 rounded-full border text-center text-sm leading-10 font-semibold";

/** Minhas tarefas e, para Admin e coordenador, as que eu passei para outras pessoas. */
export default async function Tarefas({ searchParams }: PageProps<"/tarefas">) {
  const sessao = await carregarSessao();
  if (!sessao) return null;
  const { aba: pedida } = await searchParams;
  const aba = sessao.veEquipe && pedida === "passei" ? "passei" : "minhas";

  const supabase = await criarClienteSupabase();
  const { data } = await supabase
    .from("tarefas")
    .select("id, titulo, descricao, prioridade, entrega, criado_por, criado_em, tarefas_responsaveis(usuario_id, comentario, concluida_em, perfis(nome))")
    .order("entrega", { ascending: true, nullsFirst: false })
    .order("criado_em", { ascending: false })
    .limit(200)
    .returns<Tarefa[]>();
  const todas = data ?? [];

  // Abriu as tarefas: os alertas de tarefa nova somem.
  if (aba === "minhas") await supabase.from("alertas").update({ lido_em: new Date().toISOString() }).eq("tipo", "tarefa").is("lido_em", null);

  const minha = (t: Tarefa) => t.tarefas_responsaveis.find((r) => r.usuario_id === sessao.usuario);
  const lista =
    aba === "minhas"
      ? todas.filter(minha).sort((a, b) => Number(Boolean(minha(a)?.concluida_em)) - Number(Boolean(minha(b)?.concluida_em)))
      : todas.filter((t) => t.criado_por === sessao.usuario && t.tarefas_responsaveis.some((r) => r.usuario_id !== sessao.usuario));

  return (
    <div className="px-6 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Tarefas</h1>
        <Link href="/tarefas/nova" aria-label="Nova tarefa" className="flex size-11 items-center justify-center rounded-full bg-roxo text-2xl leading-none font-semibold">
          +
        </Link>
      </div>

      {sessao.veEquipe ? (
        <nav aria-label="Quais tarefas" className="mt-4 flex gap-2">
          <Link href="/tarefas" aria-current={aba === "minhas" ? "page" : undefined} className={`${ABA} ${aba === "minhas" ? "border-roxo bg-roxo" : "border-linha-forte"}`}>
            Minhas
          </Link>
          <Link href="/tarefas?aba=passei" aria-current={aba === "passei" ? "page" : undefined} className={`${ABA} ${aba === "passei" ? "border-roxo bg-roxo" : "border-linha-forte"}`}>
            Que eu passei
          </Link>
        </nav>
      ) : null}

      <ul className="mt-4 flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start">
        {lista.map((t) => {
          const eu = minha(t);
          const feitas = t.tarefas_responsaveis.filter((r) => r.concluida_em).length;
          return (
            <li key={t.id} className={`rounded-2xl bg-superficie p-4 ring-1 ring-borda ${aba === "minhas" && eu?.concluida_em ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-2 text-xs">
                <span className={`rounded-full px-2.5 py-0.5 font-semibold ${COR[t.prioridade]}`}>{NOME_PRIORIDADE[t.prioridade]}</span>
                {t.entrega ? <span className="text-mutado">Entrega {formatarEntrega(t.entrega)}</span> : null}
              </div>
              <h2 className={`mt-2 font-corpo text-[17px] font-semibold ${aba === "minhas" && eu?.concluida_em ? "line-through" : ""}`}>{t.titulo}</h2>
              {t.descricao ? <p className="texto-longo mt-1 text-sm whitespace-pre-line text-mutado">{t.descricao}</p> : null}

              {aba === "minhas" && eu ? (
                <form action={atualizarMinhaTarefa} className="mt-3 flex flex-col gap-2">
                  <input type="hidden" name="tarefa" value={t.id} />
                  <label className="text-xs font-semibold text-suave">
                    Comentário
                    <textarea
                      name="comentario"
                      rows={2}
                      maxLength={2000}
                      defaultValue={eu.comentario ?? ""}
                      className="mt-1 w-full resize-none rounded-xl border border-borda bg-fundo px-3 py-2 text-sm font-normal text-texto outline-none focus:border-roxo-claro"
                    />
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="flex flex-1 cursor-pointer items-center gap-2 text-sm">
                      <input type="checkbox" name="concluida" defaultChecked={Boolean(eu.concluida_em)} className="size-5 accent-roxo" />
                      Tarefa completa
                    </label>
                    <button type="submit" className="h-9 rounded-lg bg-roxo px-4 text-xs font-semibold">
                      Salvar
                    </button>
                  </div>
                </form>
              ) : null}

              {aba === "passei" ? (
                <div className="mt-3 border-t border-borda pt-2">
                  <p className="text-xs text-mutado">
                    {feitas} de {t.tarefas_responsaveis.length} concluíram
                  </p>
                  <ul className="mt-1 flex flex-col gap-1">
                    {t.tarefas_responsaveis.map((r) => (
                      <li key={r.usuario_id} className="text-sm">
                        <span className={r.concluida_em ? "text-roxo-claro" : ""}>{r.concluida_em ? "✓ " : "○ "}</span>
                        {r.perfis?.nome || "Sem nome"}
                        {r.comentario ? <span className="texto-longo block pl-4 text-xs text-mutado">{r.comentario}</span> : null}
                      </li>
                    ))}
                  </ul>
                  <form action={apagarTarefa} className="mt-2">
                    <input type="hidden" name="tarefa" value={t.id} />
                    <details className="group">
                      <summary className="w-fit cursor-pointer list-none text-xs font-semibold text-mutado underline group-open:hidden">Apagar tarefa</summary>
                      <button type="submit" className="h-8 rounded-lg bg-erro/20 px-3 text-xs font-semibold text-erro ring-1 ring-erro">
                        Confirmar: apagar
                      </button>
                    </details>
                  </form>
                </div>
              ) : null}
            </li>
          );
        })}
        {lista.length ? null : (
          <li className="mt-6 text-center text-sm text-mutado">{aba === "minhas" ? "Nenhuma tarefa para você." : "Você ainda não passou tarefas."}</li>
        )}
      </ul>
    </div>
  );
}
