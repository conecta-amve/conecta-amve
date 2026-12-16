import Link from "next/link";
import type { ReactNode } from "react";

import { IconeSeta } from "@/components/icones";

export type Opcao = { rotulo: string; href: string; icone: ReactNode; detalhe?: string; neutro?: boolean };

/** Lista de opções do Perfil e do Menu, no estilo do canvas. */
export function ListaOpcoes({ opcoes, rotulo }: { opcoes: Opcao[]; rotulo: string }) {
  return (
    <nav aria-label={rotulo} className="flex flex-col px-5 pt-2 md:grid md:grid-cols-2 md:gap-x-6">
      {opcoes.map((o) => (
        <Link
          key={o.href + o.rotulo}
          href={o.href}
          className="flex min-h-[60px] items-center gap-4 border-b border-linha px-2 text-[17px] font-medium"
        >
          <span
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${o.neutro ? "bg-elevado" : "bg-roxo"}`}
          >
            {o.icone}
          </span>
          <span className="flex flex-1 flex-col">
            <span>{o.rotulo}</span>
            {o.detalhe ? <span className="text-xs text-mutado">{o.detalhe}</span> : null}
          </span>
          <IconeSeta className="size-[18px] text-apagado" />
        </Link>
      ))}
    </nav>
  );
}
