import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Avatar } from "@/components/avatar";
import { IconeAgenda, IconeBiblioteca, IconeReunioes } from "@/components/icones";
import { carregarSessao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Início" };

const ATALHOS: { rotulo: string; href?: string; icone?: ReactNode }[] = [
  { rotulo: "Agenda", href: "/agenda", icone: <IconeAgenda className="size-11" /> },
  { rotulo: "Reuniões", href: "/reunioes", icone: <IconeReunioes className="h-10 w-14" /> },
  { rotulo: "A definir" },
  { rotulo: "Biblioteca", href: "/biblioteca", icone: <IconeBiblioteca /> },
];

// Próximo evento, Notícias e Eventos mostram o estado vazio até a migração da Agenda.
export default async function Inicio() {
  const sessao = await carregarSessao();
  const nome = sessao?.nome ?? "Embaixador";

  return (
    <>
      <section className="flex items-center gap-4 border-b-[6px] border-white px-7 py-10">
        <Avatar nome={nome} tamanho="g" />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[19px] text-[#E6E6E6]">Boas vindas</span>
          <span className="truncate text-[28px] leading-tight font-medium">{nome}</span>
        </div>
      </section>

      <section aria-labelledby="proximo" className="flex flex-col gap-1 border-b border-borda px-7 pt-5 pb-6">
        <h2 id="proximo" className="font-corpo text-[19px] font-medium">
          Próximo evento
        </h2>
        <p className="text-sm text-mutado">Nada agendado por enquanto. Quando houver reunião ou evento, ele aparece aqui.</p>
      </section>

      <nav aria-label="Atalhos" className="grid grid-cols-4 gap-4 border-b border-borda px-7 pt-5 pb-6">
        {ATALHOS.map(({ rotulo, href, icone }) => {
          const caixa = (
            <>
              <span
                className={`flex aspect-square w-full max-w-[72px] items-center justify-center rounded-2xl ${href ? "bg-roxo" : "bg-roxo/40"}`}
              >
                {icone}
              </span>
              <span>{rotulo}</span>
            </>
          );
          const classe = "flex flex-col items-center gap-2 text-[11px] text-[#E6E6E6]";
          return href ? (
            <Link key={rotulo} href={href} className={classe}>
              {caixa}
            </Link>
          ) : (
            <div key={rotulo} className={`${classe} opacity-60`} aria-hidden="true">
              {caixa}
            </div>
          );
        })}
      </nav>

      <Vitrine id="noticias" titulo="Notícias" vazio="As notícias da coordenação aparecem aqui." />
      <Vitrine id="eventos" titulo="Eventos" vazio="Os eventos abertos aparecem aqui." />
    </>
  );
}

function Vitrine({ id, titulo, vazio }: { id: string; titulo: string; vazio: string }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 px-7 pt-5 pb-2">
      <h2 id={id} className="text-lg font-bold uppercase">
        {titulo}
      </h2>
      <article className="flex h-[142px] flex-col justify-end gap-1 rounded-[18px] bg-roxo px-5 py-[18px]">
        <span className="text-xs text-[#E9D6F7]">Em breve</span>
        <span className="text-[17px] font-semibold">{vazio}</span>
      </article>
    </section>
  );
}
