import type { Metadata } from "next";
import Link from "next/link";

import { CartaoEvento } from "@/components/cartao-evento";
import { CAMPOS_AGENDA, formatarDiaLongo, inicioDeHoje, type ItemAgenda } from "@/lib/eventos";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { RolarAte } from "./rolar-ate";

export const metadata: Metadata = { title: "Reuniões" };

/**
 * Linha do tempo das reuniões da pessoa (do grupo, para todos ou para ela).
 * Abre na próxima; rolando para cima, as anteriores; para baixo, as futuras.
 * Toda reunião cadastrada na Agenda aparece aqui sozinha: a fonte é a mesma.
 */
export default async function Reunioes() {
  const supabase = await criarClienteSupabase();
  const hoje = inicioDeHoje();
  const base = () => supabase.from("agenda").select(CAMPOS_AGENDA).eq("tipo", "reuniao").eq("na_minha", true);
  const [{ data: anteriores }, { data: proximas }] = await Promise.all([
    base().lt("inicio", hoje).order("inicio", { ascending: false }).limit(20).returns<ItemAgenda[]>(),
    base().gte("inicio", hoje).order("inicio").limit(50).returns<ItemAgenda[]>(),
  ]);
  const passadas = (anteriores ?? []).reverse();
  const futuras = proximas ?? [];

  return (
    <div className="px-6 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Reuniões</h1>
        <Link href="/agenda/novo" aria-label="Nova reunião" className="flex size-11 items-center justify-center rounded-full bg-roxo text-2xl leading-none font-bold">
          +
        </Link>
      </div>

      {passadas.length === 0 && futuras.length === 0 ? (
        <p className="mt-10 text-center text-sm text-mutado">Nenhuma reunião por enquanto. As reuniões do seu grupo aparecem aqui.</p>
      ) : null}

      <ol className="relative mt-4 border-l border-borda pl-5">
        {passadas.map((r) => (
          <li key={r.id} className="relative pb-6 opacity-60">
            <span aria-hidden="true" className="absolute top-1.5 -left-[26px] size-3 rounded-full bg-linha-forte" />
            <p className="text-xs font-semibold text-mutado first-letter:uppercase">{formatarDiaLongo(r.inicio)}</p>
            <div className="mt-1">
              <CartaoEvento evento={r} confirmar={false} />
            </div>
            <p className="mt-1 text-xs text-mutado">Ata: em breve</p>
          </li>
        ))}

        {futuras.map((r, i) => (
          <li key={r.id} id={i === 0 ? "proxima" : undefined} className="relative scroll-mt-24 pb-6">
            <span
              aria-hidden="true"
              className={`absolute top-1.5 -left-[26px] size-3 rounded-full ${i === 0 ? "bg-[#F87D73] ring-4 ring-[#F87D73]/25" : "bg-roxo-claro"}`}
            />
            <p className={`text-xs font-semibold first-letter:uppercase ${i === 0 ? "text-[#F87D73]" : "text-roxo-claro"}`}>
              {i === 0 ? "Próxima · " : ""}
              {formatarDiaLongo(r.inicio)}
            </p>
            <div className="mt-1">
              <CartaoEvento evento={r} />
            </div>
          </li>
        ))}
      </ol>

      {futuras.length ? <RolarAte id="proxima" /> : null}
    </div>
  );
}
