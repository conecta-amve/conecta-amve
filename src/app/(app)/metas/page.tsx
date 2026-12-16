import type { Metadata } from "next";
import Link from "next/link";

import { corDoItem } from "@/lib/programa";
import { avanco, CAMPOS_META, consolidar, formatarNumero, infoIndicador, type LinhaPainel, type Meta } from "@/lib/metas";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Metas 2027" };

function Barra({ valor, cor }: { valor: number | null; cor: string }) {
  return (
    <span className="block h-2 overflow-hidden rounded-full bg-elevado" aria-hidden="true">
      <i className="block h-full rounded-full" style={{ width: `${valor ?? 0}%`, background: cor }} />
    </span>
  );
}

/**
 * Painel de metas do ano, por grupo, para todos os embaixadores (decisão do Junior: ver o
 * painel inteiro cria referência entre os grupos). O realizado automático vem do banco, na hora.
 */
export default async function Metas({ searchParams }: PageProps<"/metas">) {
  const { grupo: grupoParam } = await searchParams;
  const sessao = await carregarSessao();
  const supabase = await criarClienteSupabase();
  const [{ data: metas }, { data: painel }, { data: grupos }, { data: itens }] = await Promise.all([
    supabase.from("metas").select(CAMPOS_META).eq("ativo", true).order("ordem").order("criado_em").returns<Meta[]>(),
    supabase.rpc("painel_metas"),
    supabase.from("grupos").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("programa_itens").select("id, titulo"),
  ]);
  const linhas = (painel ?? []) as LinhaPainel[];
  const listaGrupos = grupos ?? [];
  const grupo = listaGrupos.find((g) => g.id === grupoParam);
  const nomeItem = new Map((itens ?? []).map((i) => [i.id, i.titulo]));
  const nomeGrupo = new Map(listaGrupos.map((g) => [g.id, g.nome]));
  const meusGrupos = new Set((sessao?.grupos ?? []).map((g) => g.id));

  return (
    <div className="px-5 pt-[22px] pb-6">
      <p className="rotulo mb-2 text-rotulo">Metas 2027 · por grupo</p>
      <h1 className="text-[22px] leading-[1.18] tracking-[-0.02em]">Onde cada grupo está nas metas do ano.</h1>
      <p className="mt-2 text-sm text-mutado">O geral junta os grupos. O que o app conta sozinho se atualiza na hora; o resto, a coordenação lança.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/programa" className="inline-flex h-9 items-center rounded-full border border-borda px-4 text-xs font-semibold">
          Programa 2027
        </Link>
        {sessao?.ehAdmin ? (
          <Link href="/gestao/metas" className="inline-flex h-9 items-center rounded-full border border-borda px-4 text-xs font-semibold">
            Editar metas
          </Link>
        ) : null}
      </div>

      <nav aria-label="Grupo" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1">
        {[{ id: undefined, nome: "Todos os grupos" }, ...listaGrupos].map((g) => (
          <Link
            key={g.nome}
            href={g.id ? `/metas?grupo=${g.id}` : "/metas"}
            aria-current={grupo?.id === g.id ? "page" : undefined}
            className={`h-8 shrink-0 rounded-full border px-3 text-xs leading-[30px] font-semibold whitespace-nowrap ${grupo?.id === g.id ? "border-reuniao text-texto" : "border-borda text-mutado"}`}
          >
            {g.nome}
          </Link>
        ))}
      </nav>

      {!metas?.length ? <p className="mt-6 text-sm text-mutado">Nenhuma meta cadastrada ainda.</p> : null}

      <div className="mt-4 flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start">
        {(metas ?? []).map((m, i) => {
          const daMeta = linhas.filter((l) => l.meta_id === m.id);
          const info = infoIndicador(m.indicador);
          const sufixo = info.sufixo ?? "";
          const cor = corDoItem(i);
          const destaque = grupo ? daMeta.find((l) => l.grupo_id === grupo.id) : undefined;
          const geral = consolidar(m, daMeta);
          const alvo = grupo ? (destaque?.alvo ?? null) : geral.alvo;
          const feito = grupo ? (destaque?.realizado ?? null) : geral.realizado;
          const pct = avanco(alvo, feito);
          const porGrupo = [...daMeta].sort((a, b) => (avanco(b.alvo, b.realizado) ?? -1) - (avanco(a.alvo, a.realizado) ?? -1));
          return (
            <article key={m.id} className="rounded-[14px] border border-borda bg-superficie p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {m.item_id && nomeItem.get(m.item_id) ? <p className="rotulo truncate text-mutado">{nomeItem.get(m.item_id)}</p> : null}
                  <h2 className="mt-1 text-[15px] leading-snug font-semibold">{m.titulo}</h2>
                </div>
                <span className="shrink-0 rounded-full border border-borda px-2 py-0.5 text-[10px] font-medium text-mutado">
                  {m.indicador === "manual" ? "Manual" : "Automática"}
                </span>
              </div>
              <p className="mt-3 font-titulo text-2xl leading-none font-semibold" style={{ color: cor }}>
                {formatarNumero(feito)}
                {feito !== null ? sufixo : ""}
                <span className="ml-1.5 text-sm font-medium text-mutado">
                  {alvo !== null ? `de ${formatarNumero(alvo)}${sufixo}` : "sem alvo definido"}
                  {!grupo && geral.grupos && alvo !== null ? " grupos com todas" : ""}
                </span>
              </p>
              <div className="mt-2">
                <Barra valor={pct} cor={cor} />
              </div>
              {!grupo && daMeta.length ? (
                <ul className="mt-3 flex flex-col gap-2 border-t border-borda pt-3">
                  {porGrupo.map((l) => (
                    <li key={l.grupo_id} className="grid grid-cols-[minmax(0,1fr)_72px_64px] items-center gap-2 text-xs">
                      <span className={`truncate ${meusGrupos.has(l.grupo_id) ? "font-semibold text-texto" : "text-mutado"}`}>{nomeGrupo.get(l.grupo_id)}</span>
                      <Barra valor={avanco(l.alvo, l.realizado)} cor={cor} />
                      <span className="text-right tabular-nums">
                        {formatarNumero(l.realizado)}
                        {l.alvo !== null ? ` / ${formatarNumero(l.alvo)}` : ""}
                        {sufixo && l.realizado !== null ? sufixo : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
