import type { Metadata } from "next";
import Link from "next/link";

import { CartaoEvento } from "@/components/cartao-evento";
import { CAMPOS_AGENDA, CATEGORIAS, chaveDia, formatarDiaLongo, inicioDeHoje, type ItemAgenda } from "@/lib/eventos";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Agenda" };

const FILTROS = [
  { valor: "minha", rotulo: "Minha" },
  { valor: "grupo", rotulo: "Grupo" },
  { valor: "todos", rotulo: "Todos" },
] as const;

/** Uma agenda só, com filtros Minha, Grupo e Todos. Quem vê o quê é decidido pela RLS. */
export default async function Agenda({ searchParams }: PageProps<"/agenda">) {
  const parametros = await searchParams;
  const sessao = await carregarSessao();
  const grupos = sessao?.grupos ?? [];
  const filtro = FILTROS.some((f) => f.valor === parametros.filtro) ? String(parametros.filtro) : "minha";
  const grupo = grupos.find((g) => g.id === parametros.grupo)?.id ?? grupos[0]?.id;
  const categoria = CATEGORIAS.find((c) => c.valor === parametros.cat)?.valor;
  const link = (mudar: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const atual = { filtro, grupo: filtro === "grupo" ? grupo : undefined, cat: categoria, ...mudar };
    for (const [k, v] of Object.entries(atual)) if (v) p.set(k, v);
    return `/agenda?${p.toString()}`;
  };

  const supabase = await criarClienteSupabase();
  let consulta = supabase.from("agenda").select(CAMPOS_AGENDA).gte("inicio", inicioDeHoje()).order("inicio").limit(100);
  if (categoria) consulta = consulta.contains("categorias", [categoria]);
  if (filtro === "minha") consulta = consulta.eq("na_minha", true);
  if (filtro === "grupo") consulta = grupo ? consulta.contains("grupos", [grupo]) : consulta.eq("id", "00000000-0000-0000-0000-000000000000");
  const { data } = await consulta.returns<ItemAgenda[]>();
  const eventos = data ?? [];

  const porDia = new Map<string, ItemAgenda[]>();
  for (const e of eventos) porDia.set(chaveDia(e.inicio), [...(porDia.get(chaveDia(e.inicio)) ?? []), e]);

  return (
    <div className="px-6 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Agenda</h1>
        <Link
          href="/agenda/novo"
          aria-label="Novo compromisso"
          className="flex size-11 items-center justify-center rounded-full bg-roxo text-2xl leading-none font-bold"
        >
          +
        </Link>
      </div>

      <nav aria-label="Filtro da agenda" className="mt-4 flex gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.valor}
            href={link({ filtro: f.valor, grupo: undefined })}
            aria-current={filtro === f.valor ? "page" : undefined}
            className={`h-10 flex-1 rounded-full border text-center text-sm leading-10 font-semibold ${filtro === f.valor ? "border-roxo bg-roxo" : "border-linha-forte"}`}
          >
            {f.rotulo}
          </Link>
        ))}
      </nav>

      {filtro === "grupo" && grupos.length > 1 ? (
        <nav aria-label="Grupo" className="mt-3 flex flex-wrap gap-2">
          {grupos.map((g) => (
            <Link
              key={g.id}
              href={link({ grupo: g.id })}
              aria-current={grupo === g.id ? "page" : undefined}
              className={`h-9 rounded-full border px-3 text-[13px] leading-9 font-semibold ${grupo === g.id ? "border-roxo-claro" : "border-borda text-mutado"}`}
            >
              {g.nome}
            </Link>
          ))}
        </nav>
      ) : null}

      <nav aria-label="Categoria" className="mt-3 flex flex-wrap gap-2">
        {[{ valor: undefined, rotulo: "Todas" }, ...CATEGORIAS].map((c) => (
          <Link
            key={c.rotulo}
            href={link({ cat: c.valor })}
            aria-current={categoria === c.valor ? "page" : undefined}
            className={`h-8 rounded-full border px-3 text-xs leading-8 font-semibold ${categoria === c.valor ? "border-roxo-claro text-texto" : "border-borda text-mutado"}`}
          >
            {c.rotulo}
          </Link>
        ))}
      </nav>

      {eventos.length === 0 ? (
        <p className="mt-10 text-center text-sm text-mutado">
          {filtro === "grupo" && !grupo ? "Você ainda não está em nenhum grupo." : "Nada agendado daqui para frente."}
        </p>
      ) : (
        [...porDia.entries()].map(([dia, lista]) => (
          <section key={dia} className="mt-6">
            <h2 className="border-b border-borda pb-2 font-corpo text-sm font-semibold text-roxo-claro first-letter:uppercase">
              {formatarDiaLongo(lista[0].inicio)}
            </h2>
            <ul className="flex flex-col">
              {lista.map((e) => (
                <li key={e.id} className="border-b border-borda py-4">
                  <CartaoEvento evento={e} mostrarDia={false} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
