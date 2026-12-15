import type { Metadata } from "next";

import { IconeAgenda, IconeMensagem, IconeTarefa } from "@/components/icones";
import { quandoCurto } from "@/lib/mensagens";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { marcarTodosLidos } from "./actions";
import { AtivarPush } from "./ativar-push";

export const metadata: Metadata = { title: "Alertas" };

type Alerta = { id: string; tipo: "tarefa" | "mensagem" | "reuniao" | "evento"; titulo: string; texto: string | null; criado_em: string; lido_em: string | null };

const ICONE = { tarefa: IconeTarefa, mensagem: IconeMensagem, reuniao: IconeAgenda, evento: IconeAgenda };

/** Avisos de tarefa, mensagem, reunião e evento novos. Tocar abre e apaga a bolinha. */
export default async function Alertas() {
  const supabase = await criarClienteSupabase();
  const { data } = await supabase
    .from("alertas")
    .select("id, tipo, titulo, texto, criado_em, lido_em")
    .order("criado_em", { ascending: false })
    .limit(60)
    .returns<Alerta[]>();
  const alertas = data ?? [];
  const novos = alertas.filter((a) => !a.lido_em).length;

  return (
    <div className="px-6 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Alertas</h1>
        {novos ? (
          <form action={marcarTodosLidos}>
            <button type="submit" className="text-sm font-semibold text-roxo-claro underline">
              Marcar todos como lidos
            </button>
          </form>
        ) : null}
      </div>

      <AtivarPush />

      <ul className="mt-4 flex flex-col gap-2">
        {alertas.map((a) => {
          const Icone = ICONE[a.tipo];
          return (
            <li key={a.id}>
              <a
                href={`/alertas/${a.id}`}
                className={`flex items-start gap-3 rounded-2xl p-3.5 ring-1 ${a.lido_em ? "ring-borda" : "bg-superficie ring-roxo/60"}`}
              >
                <span className="relative mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-linha">
                  <Icone className="size-5" />
                  {a.lido_em ? null : <span aria-label="novo" className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-[#F87D73] ring-2 ring-fundo" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className={`font-corpo text-[15px] ${a.lido_em ? "font-semibold text-mutado" : "font-semibold"}`}>{a.titulo}</p>
                    <span className="shrink-0 text-xs text-mutado">{quandoCurto(a.criado_em)}</span>
                  </div>
                  {a.texto ? <p className="mt-0.5 line-clamp-2 text-sm text-mutado">{a.texto}</p> : null}
                </div>
              </a>
            </li>
          );
        })}
        {alertas.length ? null : <li className="mt-6 text-center text-sm text-mutado">Nenhum alerta por enquanto.</li>}
      </ul>
    </div>
  );
}
