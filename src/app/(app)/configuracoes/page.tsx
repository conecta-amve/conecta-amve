import type { Metadata } from "next";
import { cookies } from "next/headers";

import { COOKIE_TEMA, lerTema } from "@/lib/tema";
import { salvarTema } from "./actions";

export const metadata: Metadata = { title: "Configurações" };

/** Configurações do app. Por enquanto, o tema: um botão deslizante, igual ao das Notificações. */
export default async function Configuracoes() {
  const claro = lerTema((await cookies()).get(COOKIE_TEMA)?.value) === "claro";

  return (
    <div className="px-6 pt-6">
      <h1 className="text-xl font-semibold">Configurações</h1>

      <form action={salvarTema} className="mt-6 border-b border-borda">
        <input type="hidden" name="tema" value={claro ? "escuro" : "claro"} />
        <button type="submit" role="switch" aria-checked={claro} className="flex min-h-[64px] w-full items-center gap-4 py-2 text-left">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[17px] font-medium">Tema claro</span>
            <span className="text-xs text-mutado">{claro ? "Fundo claro. Desligue para voltar ao escuro." : "Desligado: o app fica no tema escuro."}</span>
          </span>
          <span
            aria-hidden="true"
            className={`flex h-7 w-12 shrink-0 items-center rounded-full p-[3px] ${claro ? "justify-end bg-roxo" : "justify-start bg-borda"}`}
          >
            <span className="size-[22px] rounded-full bg-white" />
          </span>
        </button>
      </form>
      <p className="mt-3 text-xs text-mutado">Vale para este aparelho.</p>
    </div>
  );
}
