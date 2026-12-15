import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Interruptor } from "@/components/interruptor";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { apagarFormato, ativarFormato, criarFormato, salvarFormato } from "./actions";

export const metadata: Metadata = { title: "Formatos de evento" };

const CAMPO = "h-10 rounded-lg border border-borda bg-superficie px-3 text-sm";

/**
 * Formatos de evento (Café & Conexões, Innovation Day...). Só o Admin cadastra; todo mundo
 * vê o formato no evento e filtra a Agenda por ele. Inativo some do cadastro de evento
 * e do filtro, mas continua nos eventos que já usam.
 */
export default async function Formatos({ searchParams }: PageProps<"/gestao/formatos">) {
  const sessao = await carregarSessao();
  if (!sessao?.ehAdmin) redirect("/gestao");
  const { erro } = await searchParams;

  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("formatos_evento").select("id, nome, ativo, ordem").order("ordem").order("nome");
  const formatos = data ?? [];

  return (
    <div className="px-5 pt-6">
      <Link href="/gestao" className="px-2 text-xs text-mutado">
        ‹ Gestão
      </Link>
      <h1 className="px-2 pt-2 text-xl font-semibold">Formatos de evento</h1>
      <p className="px-2 pt-1 text-sm text-mutado">Aparecem no cadastro de evento e no filtro da Agenda. Inativo some das opções, mas fica nos eventos que já usam.</p>

      {typeof erro === "string" ? (
        <p role="alert" className="mx-2 mt-4 rounded-lg bg-erro/15 px-3 py-2 text-sm text-erro">
          {erro}
        </p>
      ) : null}

      <form action={criarFormato} className="mt-5 flex gap-2 px-2">
        <input name="nome" required minLength={2} maxLength={60} placeholder="Novo formato" aria-label="Nome do novo formato" className={`${CAMPO} min-w-0 flex-1`} />
        <input name="ordem" type="number" min={0} max={999} defaultValue={formatos.length + 1} aria-label="Ordem" className={`${CAMPO} w-16`} />
        <button type="submit" className="h-10 rounded-lg bg-roxo px-4 text-sm font-semibold text-white">
          Incluir
        </button>
      </form>

      <ul className="mt-5 flex flex-col">
        {formatos.map((f) => (
          <li key={f.id} className="flex flex-col gap-2 border-b border-borda px-2 py-3">
            <form action={salvarFormato} className="flex gap-2">
              <input type="hidden" name="id" value={f.id} />
              <input name="nome" required minLength={2} maxLength={60} defaultValue={f.nome} aria-label="Nome" className={`${CAMPO} min-w-0 flex-1 ${f.ativo ? "" : "text-mutado"}`} />
              <input name="ordem" type="number" min={0} max={999} defaultValue={f.ordem} aria-label="Ordem" className={`${CAMPO} w-16`} />
              <button type="submit" className="h-10 rounded-lg border border-borda px-3 text-xs font-semibold">
                Salvar
              </button>
            </form>
            <div className="flex items-center justify-between">
              <Interruptor acao={ativarFormato} id={f.id} ativo={f.ativo} rotulo={f.nome} />
              {/* Confirmação em dois toques, sem depender de JavaScript. */}
              <details className="group relative">
                <summary className="flex h-9 cursor-pointer list-none items-center rounded-lg border border-borda px-3 text-xs font-semibold text-mutado group-open:hidden">
                  Apagar
                </summary>
                <form action={apagarFormato}>
                  <input type="hidden" name="id" value={f.id} />
                  <button type="submit" className="h-9 rounded-lg bg-erro/20 px-3 text-xs font-semibold text-erro ring-1 ring-erro">
                    Confirmar
                  </button>
                </form>
              </details>
            </div>
          </li>
        ))}
      </ul>
      {formatos.length === 0 ? <p className="mt-2 px-2 text-sm text-mutado">Nenhum formato cadastrado.</p> : null}
    </div>
  );
}
