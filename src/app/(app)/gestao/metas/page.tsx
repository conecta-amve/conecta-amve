import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CAMPOS_META, INDICADORES, type Meta } from "@/lib/metas";
import { SECOES } from "@/lib/programa";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { apagarMeta, criarMeta, salvarGrupos, salvarMeta } from "./actions";

export const metadata: Metadata = { title: "Editar metas" };

const CAMPO = "h-10 rounded-lg border border-borda bg-superficie px-3 text-sm";
const PEQUENO = "h-9 w-full rounded-lg border border-borda bg-superficie px-2 text-sm";

type Opcao = { id: string; nome: string };
type Item = { id: string; titulo: string; secao: string };

function CamposMeta({ meta, itens, formatos }: { meta?: Meta; itens: Item[]; formatos: Opcao[] }) {
  const nomeSecao = new Map(SECOES.map((s) => [s.valor, s.nome]));
  return (
    <>
      <input name="titulo" required minLength={2} maxLength={160} defaultValue={meta?.titulo} placeholder="Nome da meta" aria-label="Nome da meta" className={CAMPO} />
      <label className="flex flex-col gap-1 text-xs text-mutado">
        Item do Programa 2027
        <select name="item" defaultValue={meta?.item_id ?? ""} className={CAMPO}>
          <option value="">Nenhum</option>
          {itens.map((i) => (
            <option key={i.id} value={i.id}>
              {nomeSecao.get(i.secao as never) ?? i.secao}: {i.titulo.length > 60 ? `${i.titulo.slice(0, 59)}...` : i.titulo}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-mutado">
        Como conta
        <select name="indicador" defaultValue={meta?.indicador ?? "manual"} className={CAMPO}>
          {INDICADORES.map((i) => (
            <option key={i.valor} value={i.valor}>
              {i.rotulo}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-mutado">
        Formato (só para eventos de um formato)
        <select name="formato" defaultValue={meta?.formato_id ?? ""} className={CAMPO}>
          <option value="">Nenhum</option>
          {formatos.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nome}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-1 text-xs text-mutado">
          Alvo por grupo
          <input name="alvo" inputMode="decimal" defaultValue={meta?.alvo_padrao ?? ""} placeholder="sem alvo" className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-mutado">
          Ano
          <input name="ano" type="number" min={2026} max={2100} defaultValue={meta?.ano ?? 2027} className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-mutado">
          Ordem
          <input name="ordem" type="number" min={0} max={999} defaultValue={meta?.ordem ?? 0} className={CAMPO} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="ativo" defaultChecked={meta?.ativo ?? true} className="size-4 accent-roxo" />
        Ativa (aparece no painel)
      </label>
    </>
  );
}

/** Edição das metas, só para o Admin: a meta, o alvo de cada grupo e o realizado das manuais. */
export default async function EditarMetas({ searchParams }: PageProps<"/gestao/metas">) {
  const sessao = await carregarSessao();
  if (!sessao?.ehAdmin) redirect("/metas");
  const { erro } = await searchParams;

  const supabase = await criarClienteSupabase();
  const [{ data: metas }, { data: porGrupo }, { data: grupos }, { data: itens }, { data: formatos }] = await Promise.all([
    supabase.from("metas").select(CAMPOS_META).order("ordem").order("criado_em").returns<Meta[]>(),
    supabase.from("metas_grupos").select("meta_id, grupo_id, alvo, realizado"),
    supabase.from("grupos").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("programa_itens").select("id, titulo, secao").order("secao").order("ordem").returns<Item[]>(),
    supabase.from("formatos_evento").select("id, nome").order("ordem").order("nome"),
  ]);
  const valores = new Map((porGrupo ?? []).map((v) => [`${v.meta_id}:${v.grupo_id}`, v]));

  return (
    <div className="px-5 pt-6 pb-6">
      <Link href="/gestao" className="px-2 text-xs text-mutado">
        ‹ Gestão
      </Link>
      <h1 className="px-2 pt-2 text-xl font-semibold">Metas 2027</h1>
      <p className="px-2 pt-1 text-sm text-mutado">
        Cada meta vale por grupo; o painel junta os grupos no geral.{" "}
        <Link href="/metas" className="underline">
          Ver o painel
        </Link>
      </p>

      {typeof erro === "string" ? (
        <p role="alert" className="mx-2 mt-4 rounded-lg bg-erro/15 px-3 py-2 text-sm text-erro">
          {erro}
        </p>
      ) : null}

      <ul className="mt-5 flex flex-col gap-4">
        {(metas ?? []).map((m) => (
          <li key={m.id} id={`m-${m.id}`} className={`scroll-mt-4 rounded-[14px] border border-borda bg-superficie p-3 ${m.ativo ? "" : "opacity-70"}`}>
            <form action={salvarMeta} className="flex flex-col gap-2">
              <input type="hidden" name="id" value={m.id} />
              <CamposMeta meta={m} itens={itens ?? []} formatos={formatos ?? []} />
              <button type="submit" className="h-9 self-start rounded-lg border border-borda px-3 text-xs font-semibold">
                Salvar meta
              </button>
            </form>

            <form action={salvarGrupos} className="mt-4 border-t border-borda pt-3">
              <input type="hidden" name="id" value={m.id} />
              <p className="text-xs font-semibold">Por grupo</p>
              <p className="text-[11px] text-mutado">
                Alvo vazio usa o padrão.{m.indicador === "manual" ? " Lance aqui o realizado de cada grupo." : " O realizado o app conta sozinho."}
              </p>
              {/* Uma linha por grupo: nome à esquerda, Alvo (e Realizado, nas manuais) à direita, sempre alinhados. */}
              <div className="mt-2 flex flex-col gap-1.5 text-xs">
                <div className={`grid items-center gap-x-2 ${m.indicador === "manual" ? "grid-cols-[minmax(0,1fr)_80px_80px]" : "grid-cols-[minmax(0,1fr)_80px]"}`}>
                  <span />
                  <span className="text-mutado">Alvo</span>
                  {m.indicador === "manual" ? <span className="text-mutado">Realizado</span> : null}
                </div>
                {(grupos ?? []).map((g) => {
                  const v = valores.get(`${m.id}:${g.id}`);
                  return (
                    <div
                      key={g.id}
                      className={`grid items-center gap-x-2 ${m.indicador === "manual" ? "grid-cols-[minmax(0,1fr)_80px_80px]" : "grid-cols-[minmax(0,1fr)_80px]"}`}
                    >
                      <input type="hidden" name="grupo" value={g.id} />
                      <span className="truncate" title={g.nome}>
                        {g.nome}
                      </span>
                      <input
                        name={`alvo-${g.id}`}
                        inputMode="decimal"
                        defaultValue={v?.alvo ?? ""}
                        placeholder={m.alvo_padrao === null ? "-" : String(m.alvo_padrao)}
                        aria-label={`Alvo de ${g.nome}`}
                        className={PEQUENO}
                      />
                      {m.indicador === "manual" ? (
                        <input name={`realizado-${g.id}`} inputMode="decimal" defaultValue={v?.realizado ?? ""} aria-label={`Realizado de ${g.nome}`} className={PEQUENO} />
                      ) : (
                        <input type="hidden" name={`realizado-${g.id}`} value={v?.realizado ?? ""} />
                      )}
                    </div>
                  );
                })}
              </div>
              <button type="submit" className="mt-3 h-9 rounded-lg border border-borda px-3 text-xs font-semibold">
                Salvar grupos
              </button>
            </form>

            {/* Confirmação em dois toques, sem depender de JavaScript. */}
            <details className="group mt-3">
              <summary className="flex h-9 w-fit cursor-pointer list-none items-center rounded-lg border border-borda px-3 text-xs font-semibold text-mutado group-open:hidden">
                Apagar meta
              </summary>
              <form action={apagarMeta}>
                <input type="hidden" name="id" value={m.id} />
                <button type="submit" className="h-9 rounded-lg bg-erro/20 px-3 text-xs font-semibold text-erro ring-1 ring-erro">
                  Confirmar
                </button>
              </form>
            </details>
          </li>
        ))}
      </ul>

      <section id="nova" aria-labelledby="t-nova" className="mt-6 scroll-mt-4 rounded-[14px] border border-dashed border-borda p-3">
        <h2 id="t-nova" className="text-[15px] font-semibold">
          Nova meta
        </h2>
        <form action={criarMeta} className="mt-2 flex flex-col gap-2">
          <CamposMeta itens={itens ?? []} formatos={formatos ?? []} />
          <button type="submit" className="h-9 self-start rounded-lg bg-roxo px-4 text-xs font-semibold text-white">
            Incluir
          </button>
        </form>
      </section>
    </div>
  );
}
