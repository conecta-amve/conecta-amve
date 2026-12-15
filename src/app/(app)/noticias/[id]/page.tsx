/* eslint-disable @next/next/no-img-element -- capa do Storage, já reduzida no envio. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { IconeVoltar } from "@/components/icones";
import { CAMPOS_NOTICIA, formatarData, type Noticia } from "@/lib/noticias";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { apagarNoticia } from "../actions";

export const metadata: Metadata = { title: "Notícia" };

export default async function NoticiaPagina({ params }: PageProps<"/noticias/[id]">) {
  const { id } = await params;
  const sessao = await carregarSessao();
  const supabase = await criarClienteSupabase();
  const { data: n } = await supabase.from("publicacoes").select(CAMPOS_NOTICIA).eq("id", id).maybeSingle<Noticia>();
  if (!n) notFound();
  const possoApagar = sessao?.ehAdmin || n.criado_por === sessao?.usuario;

  return (
    <article className="pb-6">
      {n.capa_url ? <img src={n.capa_url} alt="" className="aspect-[5/2] w-full object-cover" /> : null}
      <div className="px-7 pt-4">
        <Link href="/noticias" className="-ml-1 flex h-11 items-center gap-1 text-sm text-mutado">
          <IconeVoltar className="size-5" /> Notícias
        </Link>
        <p className="text-xs text-mutado">{formatarData(n.criado_em)}</p>
        <h1 className="mt-1 text-[22px] leading-tight font-semibold">{n.titulo}</h1>
        <div className="texto-longo mt-4 text-[16px] leading-relaxed whitespace-pre-line text-texto-2">{n.texto}</div>
        {possoApagar ? (
          <details className="group mt-8">
            <summary className="flex h-10 w-fit cursor-pointer list-none items-center rounded-lg border border-borda px-4 text-sm font-semibold text-mutado group-open:hidden">
              Apagar notícia
            </summary>
            <form action={apagarNoticia}>
              <input type="hidden" name="id" value={n.id} />
              <button type="submit" className="h-10 rounded-lg bg-erro/20 px-4 text-sm font-semibold text-erro ring-1 ring-erro">
                Confirmar: apagar
              </button>
            </form>
          </details>
        ) : null}
      </div>
    </article>
  );
}
