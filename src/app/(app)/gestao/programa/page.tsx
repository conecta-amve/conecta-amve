import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { carregarSessao } from "@/lib/sessao";
import { CAMPOS_PROGRAMA, SECOES, type ItemPrograma, type SecaoPrograma } from "@/lib/programa";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { apagarItem, criarItem, salvarItem } from "./actions";

export const metadata: Metadata = { title: "Editar Programa 2027" };

const CAMPO = "rounded-lg border border-borda bg-superficie px-3 text-sm";
const COM_TEXTO: SecaoPrograma[] = ["prioridade", "frente"];

function Campos({ secao, item, ordem }: { secao: SecaoPrograma; item?: ItemPrograma; ordem: number }) {
  return (
    <>
      <input type="hidden" name="secao" value={secao} />
      <div className="flex gap-2">
        <input
          name="titulo"
          required
          minLength={2}
          maxLength={200}
          defaultValue={item?.titulo}
          placeholder={item ? undefined : "Novo item"}
          aria-label="Título"
          className={`${CAMPO} h-10 min-w-0 flex-1`}
        />
        <input name="ordem" type="number" min={0} max={999} defaultValue={item?.ordem ?? ordem} aria-label="Ordem" className={`${CAMPO} h-10 w-16`} />
      </div>
      {secao === "prioridade" ? (
        <input name="rotulo" maxLength={40} defaultValue={item?.rotulo ?? ""} placeholder="Etiqueta (ex.: Maio)" aria-label="Etiqueta" className={`${CAMPO} h-10`} />
      ) : null}
      {COM_TEXTO.includes(secao) ? (
        <textarea name="detalhe" rows={4} maxLength={2000} defaultValue={item?.detalhe ?? ""} placeholder="Um item por linha" aria-label="Texto" className={`${CAMPO} py-2`} />
      ) : null}
    </>
  );
}

/** Edição do Programa 2027, só para o Admin. Cada seção é uma lista com ordem. */
export default async function EditarPrograma({ searchParams }: PageProps<"/gestao/programa">) {
  const sessao = await carregarSessao();
  if (!sessao?.ehAdmin) redirect("/programa");
  const { erro } = await searchParams;

  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("programa_itens").select(CAMPOS_PROGRAMA).order("ordem").order("criado_em").returns<ItemPrograma[]>();
  const itens = data ?? [];

  return (
    <div className="px-5 pt-6 pb-6">
      <Link href="/gestao" className="px-2 text-xs text-mutado">
        ‹ Gestão
      </Link>
      <h1 className="px-2 pt-2 text-xl font-semibold">Programa 2027</h1>
      <p className="px-2 pt-1 text-sm text-mutado">
        O que todos veem em Menu &gt; Programa 2027.{" "}
        <Link href="/programa" className="underline">
          Ver a tela
        </Link>
      </p>

      {typeof erro === "string" ? (
        <p role="alert" className="mx-2 mt-4 rounded-lg bg-erro/15 px-3 py-2 text-sm text-erro">
          {erro}
        </p>
      ) : null}

      {SECOES.map((s) => {
        const lista = itens.filter((i) => i.secao === s.valor);
        return (
          <section key={s.valor} id={s.valor} aria-labelledby={`t-${s.valor}`} className="mt-8 scroll-mt-4 px-2">
            <h2 id={`t-${s.valor}`} className="text-[17px] font-semibold">
              {s.nome}
            </h2>
            <p className="text-xs text-mutado">{s.ajuda}</p>
            <ul className="mt-2 flex flex-col">
              {lista.map((i) => (
                <li key={i.id} className="flex flex-col gap-2 border-b border-borda py-3">
                  <form action={salvarItem} className="flex flex-col gap-2">
                    <input type="hidden" name="id" value={i.id} />
                    <Campos secao={s.valor} item={i} ordem={i.ordem} />
                    <div className="flex items-center justify-between gap-2">
                      <button type="submit" className="h-9 rounded-lg border border-borda px-3 text-xs font-semibold">
                        Salvar
                      </button>
                    </div>
                  </form>
                  {/* Confirmação em dois toques, sem depender de JavaScript. */}
                  <details className="group self-end">
                    <summary className="flex h-9 cursor-pointer list-none items-center rounded-lg border border-borda px-3 text-xs font-semibold text-mutado group-open:hidden">
                      Apagar
                    </summary>
                    <form action={apagarItem}>
                      <input type="hidden" name="id" value={i.id} />
                      <input type="hidden" name="secao" value={s.valor} />
                      <button type="submit" className="h-9 rounded-lg bg-erro/20 px-3 text-xs font-semibold text-erro ring-1 ring-erro">
                        Confirmar
                      </button>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
            <form action={criarItem} className="mt-3 flex flex-col gap-2 rounded-xl border border-dashed border-borda p-3">
              <Campos secao={s.valor} ordem={(lista.at(-1)?.ordem ?? 0) + 1} />
              <button type="submit" className="h-9 self-start rounded-lg bg-roxo px-4 text-xs font-semibold text-white">
                Incluir
              </button>
            </form>
          </section>
        );
      })}
    </div>
  );
}
