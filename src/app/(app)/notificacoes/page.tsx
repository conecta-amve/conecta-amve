import type { Metadata } from "next";

import { AtivarPush } from "@/app/(app)/alertas/ativar-push";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { salvarPreferencias } from "./actions";

export const metadata: Metadata = { title: "Notificações" };

const TIPOS = [
  { valor: "mensagem", rotulo: "Mensagens", detalhe: "Nova mensagem para você ou no seu grupo" },
  { valor: "reuniao", rotulo: "Reuniões", detalhe: "Reunião nova e pedido de confirmação" },
  { valor: "evento", rotulo: "Eventos", detalhe: "Evento novo e pedido de confirmação" },
  { valor: "tarefa", rotulo: "Tarefas", detalhe: "Tarefa nova para você" },
] as const;

type Preferencias = Record<(typeof TIPOS)[number]["valor"], boolean>;

/** Liga o push neste aparelho e escolhe quais avisos chegam no celular. */
export default async function Notificacoes({ searchParams }: PageProps<"/notificacoes">) {
  const { salvo } = await searchParams;
  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("preferencias_notificacao").select("mensagem, reuniao, evento, tarefa").maybeSingle<Preferencias>();
  const atual: Preferencias = data ?? { mensagem: true, reuniao: true, evento: true, tarefa: true };

  return (
    <div className="px-6 pt-6">
      <h1 className="text-xl font-semibold">Notificações</h1>
      <AtivarPush />

      <form action={salvarPreferencias} className="mt-6">
        <h2 className="font-corpo text-sm font-semibold text-roxo-claro">O que chega no celular</h2>
        <ul className="mt-2">
          {TIPOS.map((t) => (
            <li key={t.valor} className="border-b border-borda">
              <label className="flex min-h-[64px] cursor-pointer items-center gap-4 py-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[17px] font-medium">{t.rotulo}</span>
                  <span className="text-xs text-mutado">{t.detalhe}</span>
                </span>
                <input type="checkbox" name={t.valor} defaultChecked={atual[t.valor]} className="peer sr-only" />
                <span
                  aria-hidden="true"
                  className="flex h-7 w-12 shrink-0 items-center justify-start rounded-full bg-borda p-[3px] peer-checked:justify-end peer-checked:bg-roxo peer-focus-visible:ring-2 peer-focus-visible:ring-roxo-claro"
                >
                  <span className="size-[22px] rounded-full bg-white" />
                </span>
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-mutado">O que estiver desligado não chega no celular, mas continua aparecendo em Alertas.</p>
        <button type="submit" className="mt-5 h-12 w-full rounded-xl bg-roxo font-semibold">
          Salvar
        </button>
        {salvo ? (
          <p role="status" className={`mt-3 text-center text-sm ${salvo === "ok" ? "text-roxo-claro" : "text-erro"}`}>
            {salvo === "ok" ? "Preferências salvas." : "Não deu para salvar. Tente de novo."}
          </p>
        ) : null}
      </form>
    </div>
  );
}
