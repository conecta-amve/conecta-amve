import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Avatar } from "@/components/avatar";
import { CartaoEvento } from "@/components/cartao-evento";
import { CartaoNoticia } from "@/components/cartao-noticia";
import { IconeAgenda, IconeBiblioteca, IconeEquipe, IconeReunioes } from "@/components/icones";
import { CAMPOS_AGENDA, formatarDia, formatarHora, type ItemAgenda } from "@/lib/eventos";
import { CAMPOS_NOTICIA, type Noticia } from "@/lib/noticias";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Início" };

const ATALHOS: { rotulo: string; href?: string; icone?: ReactNode }[] = [
  { rotulo: "Agenda", href: "/agenda", icone: <IconeAgenda className="size-11" /> },
  { rotulo: "Reuniões", href: "/reunioes", icone: <IconeReunioes className="h-10 w-14" /> },
  { rotulo: "Embaixadores", href: "/embaixadores", icone: <IconeEquipe className="size-10" /> },
  { rotulo: "Biblioteca", href: "/biblioteca", icone: <IconeBiblioteca /> },
];

// Próximo evento: o primeiro da "Minha" agenda que ainda não começou. Calculado, nunca gravado.
// Eventos: os próximos que a pessoa vê (gerais, públicos e dos grupos dela). Com foto, a foto ocupa o card.
export default async function Inicio() {
  const sessao = await carregarSessao();
  const nome = sessao?.nome ?? "Embaixador";
  const agora = new Date().toISOString();

  const supabase = await criarClienteSupabase();
  const [{ data: proximos }, { data: abertos }, { data: noticias }] = await Promise.all([
    supabase.from("agenda").select(CAMPOS_AGENDA).eq("na_minha", true).gte("inicio", agora).order("inicio").limit(1).returns<ItemAgenda[]>(),
    supabase
      .from("agenda")
      .select(CAMPOS_AGENDA)
      .neq("alcance", "pessoal")
      .eq("tipo", "evento")
      .gte("inicio", agora)
      .order("inicio")
      .limit(3)
      .returns<ItemAgenda[]>(),
    // A notícia mais recente que a pessoa pode ver (a RLS filtra gerais e dos grupos dela).
    supabase.from("publicacoes").select(CAMPOS_NOTICIA).order("criado_em", { ascending: false }).limit(1).returns<Noticia[]>(),
  ]);
  const proximo = proximos?.[0];

  return (
    <>
      <section className="flex items-center gap-4 border-b-[6px] border-white px-7 py-10">
        <Avatar nome={nome} foto={sessao?.foto} tamanho="g" />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[19px] text-[#E6E6E6]">Boas vindas</span>
          <span className="truncate text-[28px] leading-tight font-medium">{nome}</span>
        </div>
      </section>

      <section aria-labelledby="proximo" className="flex flex-col gap-1 border-b border-borda px-7 pt-5 pb-6">
        <h2 id="proximo" className="font-corpo text-[19px] font-medium">
          Próximo evento
        </h2>
        {proximo ? (
          <div className="mt-1">
            <CartaoEvento evento={proximo} />
          </div>
        ) : (
          <p className="text-sm text-mutado">Nada agendado por enquanto. Quando houver reunião ou evento, ele aparece aqui.</p>
        )}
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

      <Vitrine id="noticias" titulo="Notícias">
        {noticias?.[0] ? (
          <>
            <CartaoNoticia noticia={noticias[0]} />
            <Link href="/noticias" className="self-end text-sm font-semibold text-roxo-claro">
              Ver todas
            </Link>
          </>
        ) : (
          <Cartao linha="Notícias" titulo="As notícias da coordenação aparecem aqui." />
        )}
      </Vitrine>
      <Vitrine id="eventos" titulo="Eventos">
        {abertos?.length ? (
          abertos.map((e) => (
            <Link key={e.id} href="/agenda?filtro=todos">
              <Cartao linha={`${formatarDia(e.inicio)} · ${formatarHora(e.inicio)}${e.local ? ` · ${e.local}` : ""}`} titulo={e.titulo} foto={e.imagem_url} />
            </Link>
          ))
        ) : (
          <Cartao linha="Em breve" titulo="Os eventos abertos aparecem aqui." />
        )}
      </Vitrine>
    </>
  );
}

function Vitrine({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 px-7 pt-5 pb-2">
      <h2 id={id} className="text-lg font-bold uppercase">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

/** Card roxo do canvas. Com foto, ela ocupa o card e o texto fica sobre um degradê (como nas Notícias). */
function Cartao({ linha, titulo, foto }: { linha: string; titulo: string; foto?: string | null }) {
  return (
    <article
      style={foto ? { backgroundImage: `linear-gradient(to top, rgba(0,0,0,.75), rgba(0,0,0,0) 65%), url(${foto})` } : undefined}
      className={`flex flex-col justify-end gap-1 rounded-[18px] bg-roxo bg-cover bg-center px-5 py-[18px] ${foto ? "aspect-video" : "h-[142px]"}`}
    >
      <span className="text-xs text-[#E9D6F7]">{linha}</span>
      <span className="text-[17px] font-semibold">{titulo}</span>
    </article>
  );
}
