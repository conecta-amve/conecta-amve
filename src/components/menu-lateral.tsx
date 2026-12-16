"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { LogoInicio } from "@/components/logo-inicio";
import { useNaoLidos } from "@/components/nao-lidos";
import {
  IconeAgenda,
  IconeAlerta,
  IconeConquista,
  IconeEquipe,
  IconeInicio,
  IconeMensagem,
  IconeMenu,
  IconeNoticia,
  IconeReunioes,
  IconeTarefa,
} from "@/components/icones";

type Item = { href: string; rotulo: string; icone: ReactNode; ponto?: "alertas" | "mensagens" };

/**
 * Navegação do computador (telas largas): a mesma do menu flutuante, mais os atalhos do Menu,
 * fixa à esquerda. No celular e no tablet ela some e vale o menu flutuante.
 */
export function MenuLateral({ veEquipe }: { veEquipe: boolean }) {
  const caminho = usePathname();
  const naoLidos = useNaoLidos();

  const principais: Item[] = [
    { href: "/inicio", rotulo: "Início", icone: <IconeInicio className="size-5" /> },
    { href: "/agenda", rotulo: "Agenda", icone: <IconeAgenda className="size-5" /> },
    { href: "/reunioes", rotulo: "Reuniões", icone: <IconeReunioes className="h-5 w-7" /> },
    { href: "/alertas", rotulo: "Alertas", icone: <IconeAlerta className="size-5" />, ponto: "alertas" },
    { href: "/mensagens", rotulo: "Mensagens", icone: <IconeMensagem className="size-5" />, ponto: "mensagens" },
  ];
  const outros: Item[] = [
    { href: "/tarefas", rotulo: "Tarefas", icone: <IconeTarefa /> },
    { href: "/embaixadores", rotulo: "Embaixadores", icone: <IconeEquipe /> },
    { href: "/noticias", rotulo: "Notícias", icone: <IconeNoticia /> },
    { href: "/programa", rotulo: "Programa 2027", icone: <IconeConquista /> },
    { href: "/metas", rotulo: "Metas 2027", icone: <IconeConquista /> },
  ];
  if (veEquipe) outros.push({ href: "/gestao", rotulo: "Gestão", icone: <IconeEquipe /> });
  outros.push(
    { href: "/sugestoes", rotulo: "Enviar sugestão", icone: <IconeMensagem className="size-5" /> },
    { href: "/menu", rotulo: "Mais opções", icone: <IconeMenu className="size-5" /> },
  );

  const linha = ({ href, rotulo, icone, ponto }: Item) => {
    const ativa = caminho === href || caminho.startsWith(`${href}/`);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={ativa ? "page" : undefined}
          className={`flex h-11 items-center gap-3 rounded-xl px-3 font-titulo text-sm font-medium ${ativa ? "bg-roxo text-white" : "text-mutado hover:bg-superficie hover:text-texto"}`}
        >
          <span className="relative flex w-7 justify-center">
            {icone}
            {ponto && naoLidos[ponto] > 0 ? (
              <span aria-label="novidades" className="absolute -top-0.5 right-0 size-2.5 rounded-full bg-[#F87D73] ring-2 ring-fundo" />
            ) : null}
          </span>
          {rotulo}
        </Link>
      </li>
    );
  };

  return (
    <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r border-borda px-4 pt-[env(safe-area-inset-top)] pb-6 lg:flex">
      <div className="flex h-[74px] shrink-0 items-center px-2">
        <LogoInicio />
      </div>
      <nav aria-label="Navegação principal" className="mt-4 flex flex-col gap-6">
        <ul className="flex flex-col gap-1">{principais.map(linha)}</ul>
        <ul className="flex flex-col gap-1 border-t border-borda pt-4">{outros.map(linha)}</ul>
      </nav>
    </aside>
  );
}
