import type { Metadata } from "next";
import Link from "next/link";

import { carregarSessao } from "@/lib/sessao";
import { CAMPOS_PROGRAMA, corDoItem, linhas, type ItemPrograma } from "@/lib/programa";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Programa 2027" };

const numero = (i: number) => String(i + 1).padStart(2, "0");

/** O planejamento do ano para todos os embaixadores. Conteúdo do Admin (Gestão > Programa 2027). */
export default async function Programa() {
  const sessao = await carregarSessao();
  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("programa_itens").select(CAMPOS_PROGRAMA).order("ordem").order("criado_em").returns<ItemPrograma[]>();
  const itens = data ?? [];
  const da = (secao: ItemPrograma["secao"]) => itens.filter((i) => i.secao === secao);
  const cidades = da("papel_cidades");
  const programa = da("papel_programa");
  const objetivos = da("objetivo");
  const prioridades = da("prioridade");
  const frentes = da("frente");

  return (
    <div className="px-5 pt-[22px] pb-6">
      <p className="rotulo mb-2 text-rotulo">Planejamento 2027 · Conecta AMVE</p>
      <h1 className="text-[22px] leading-[1.18] tracking-[-0.02em]">Um ano para dar valor aos embaixadores e conectar o Vale Europeu.</h1>
      <p className="mt-2 text-sm text-mutado">
        {objetivos.length} objetivos, {prioridades.length} prioridades e {frentes.length} frentes de ação.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/metas" className="inline-flex h-9 items-center rounded-full bg-roxo px-4 text-xs font-semibold text-white">
          Ver as metas
        </Link>
        {sessao?.ehAdmin ? (
          <Link href="/gestao/programa" className="inline-flex h-9 items-center rounded-full border border-borda px-4 text-xs font-semibold">
            Editar o Programa
          </Link>
        ) : null}
      </div>

      {cidades.length || programa.length ? (
        <section aria-labelledby="papeis" className="mt-8">
          <p className="rotulo mb-1.5 text-rotulo">Alinhamento de expectativas</p>
          <h2 id="papeis" className="text-lg font-semibold">
            Cada um com o seu papel.
          </h2>
          <div className="mt-3 flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start">
            {[
              { titulo: "Nas cidades", tag: "Com apoio dos embaixadores", sub: "O que precisamos de você.", lista: cidades, cor: corDoItem(4) },
              { titulo: "Do Programa", tag: "Coordenação do Programa", sub: "O que a Coordenação entrega.", lista: programa, cor: corDoItem(0) },
            ]
              .filter((p) => p.lista.length)
              .map((p) => (
                <article key={p.titulo} className="rounded-[14px] border border-t-4 border-borda bg-superficie p-4" style={{ borderTopColor: p.cor }}>
                  <p className="rotulo" style={{ color: p.cor }}>
                    {p.tag}
                  </p>
                  <h3 className="mt-1 text-base font-semibold">
                    {p.titulo} <span className="ml-1 text-xs font-medium text-mutado">{p.lista.length}</span>
                  </h3>
                  <p className="text-xs text-mutado">{p.sub}</p>
                  <ul className="mt-2">
                    {p.lista.map((i) => (
                      <li key={i.id} className="flex gap-2.5 border-b border-borda py-2 text-sm last:border-0">
                        <i aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: p.cor }} />
                        {i.titulo}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
          </div>
        </section>
      ) : null}

      {objetivos.length ? (
        <section aria-labelledby="objetivos" className="mt-8">
          <p className="rotulo mb-1.5 text-rotulo">Objetivos do ano</p>
          <h2 id="objetivos" className="text-lg font-semibold">
            O que 2027 precisa entregar.
          </h2>
          <ol className="mt-3 flex flex-col gap-2.5 md:grid md:grid-cols-2 md:items-start">
            {objetivos.map((o, i) => (
              <li key={o.id} className="flex gap-3.5 rounded-[14px] border border-l-4 border-borda bg-superficie p-4" style={{ borderLeftColor: corDoItem(i) }}>
                <span className="font-titulo text-2xl leading-none font-semibold" style={{ color: corDoItem(i) }}>
                  {i + 1}
                </span>
                <span className="text-[15px] leading-snug font-medium">{o.titulo}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {prioridades.length ? (
        <section aria-labelledby="prioridades" className="mt-8">
          <p className="rotulo mb-1.5 text-rotulo">Prioridades de 2027</p>
          <h2 id="prioridades" className="text-lg font-semibold">
            Onde pôr a energia.
          </h2>
          <div className="mt-3 flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start">
            {prioridades.map((p, i) => {
              const [descricao, ...lista] = linhas(p.detalhe);
              const cor = corDoItem(i + 1);
              return (
                <article key={p.id} className="rounded-[14px] border border-t-4 border-borda bg-superficie p-4" style={{ borderTopColor: cor }}>
                  {p.rotulo ? (
                    <p className="rotulo" style={{ color: cor }}>
                      {p.rotulo}
                    </p>
                  ) : null}
                  <h3 className="mt-1 text-base font-semibold">{p.titulo}</h3>
                  {descricao ? <p className="texto-longo mt-1 text-sm text-mutado">{descricao}</p> : null}
                  {lista.length ? (
                    <ul className="mt-2">
                      {lista.map((l, j) => (
                        <li key={j} className="border-t border-borda py-1.5 text-sm">
                          {l}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {frentes.length ? (
        <section aria-labelledby="frentes" className="mt-8">
          <p className="rotulo mb-1.5 text-rotulo">Ações do ano</p>
          <h2 id="frentes" className="text-lg font-semibold">
            {frentes.length} {frentes.length === 1 ? "frente" : "frentes"} para cumprir os objetivos.
          </h2>
          <p className="text-xs text-mutado">O ponto de interrogação marca uma decisão ainda em aberto.</p>
          <div className="mt-3 flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start">
            {frentes.map((f, i) => {
              const cor = corDoItem(i);
              return (
                <article key={f.id} className="rounded-[14px] border border-t-[3px] border-borda bg-superficie p-4" style={{ borderTopColor: cor }}>
                  <p className="rotulo" style={{ color: cor }}>
                    {numero(i)}
                  </p>
                  <h3 className="mt-1 text-base font-semibold">{f.titulo}</h3>
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                    {linhas(f.detalhe).map((l, j) =>
                      l.startsWith("?") ? (
                        <li key={j} className="flex gap-2">
                          <span aria-label="Em aberto" className="flex size-5 shrink-0 items-center justify-center rounded-full border border-eco text-[11px] font-semibold text-eco">
                            ?
                          </span>
                          {l.slice(1).trim()}
                        </li>
                      ) : (
                        <li key={j}>{l}</li>
                      ),
                    )}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {itens.length === 0 ? <p className="mt-8 text-sm text-mutado">O Programa 2027 ainda não foi publicado.</p> : null}
    </div>
  );
}
