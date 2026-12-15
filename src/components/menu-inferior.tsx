"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useNaoLidos } from "@/components/nao-lidos";
import { IconeAgenda, IconeAlerta, IconeInicio, IconeMenu, IconeReunioes } from "@/components/icones";

const ABAS = [
  { href: "/inicio", rotulo: "Início", Icone: IconeInicio },
  { href: "/agenda", rotulo: "Agenda", Icone: IconeAgenda },
  { href: "/reunioes", rotulo: "Reuniões", Icone: IconeReunioes },
  { href: "/alertas", rotulo: "Alerta", Icone: IconeAlerta },
  { href: "/menu", rotulo: "Menu", Icone: IconeMenu },
] as const;

/** Menu flutuante fixo no rodapé, com efeito vidro (translúcido e desfocado, como no iPhone). */
export function MenuInferior() {
  const caminho = usePathname();
  const { alertas } = useNaoLidos();
  const temAlerta = alertas > 0;

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md px-5 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <ul className="flex h-16 items-center justify-around rounded-[24px] border border-white/15 bg-[rgba(28,28,30,0.42)] px-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl backdrop-saturate-150">
        {ABAS.map(({ href, rotulo, Icone }) => {
          const ativa = caminho === href || caminho.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={ativa ? "page" : undefined}
                className={`flex h-14 min-w-14 flex-col items-center justify-end gap-0.5 text-[11px] ${ativa ? "text-roxo-claro" : "text-[#E6E6E6]"}`}
              >
                <span className="relative">
                  <Icone className={rotulo === "Reuniões" ? "h-7 w-10" : "size-7"} />
                  {href === "/alertas" && temAlerta ? (
                    <span aria-label="alertas novos" className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-[#F87D73] ring-2 ring-[#2a2a2a]" />
                  ) : null}
                </span>
                <span>{rotulo}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
