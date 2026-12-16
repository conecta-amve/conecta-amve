import type { Metadata } from "next";
import Link from "next/link";

import { CartaoNoticia } from "@/components/cartao-noticia";
import { CAMPOS_NOTICIA, type Noticia } from "@/lib/noticias";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notícias" };

/** Notícias que a pessoa pode ver (gerais e dos seus grupos), da mais recente para a mais antiga. */
export default async function Noticias() {
  const sessao = await carregarSessao();
  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("publicacoes").select(CAMPOS_NOTICIA).order("criado_em", { ascending: false }).limit(50).returns<Noticia[]>();

  return (
    <div className="px-7 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Notícias</h1>
        {sessao?.veEquipe ? (
          <Link href="/noticias/nova" aria-label="Nova notícia" className="flex size-11 items-center justify-center rounded-full bg-roxo text-2xl leading-none font-semibold">
            +
          </Link>
        ) : null}
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2 md:items-start">
        {(data ?? []).map((n) => (
          <CartaoNoticia key={n.id} noticia={n} />
        ))}
        {data?.length ? null : <p className="mt-6 text-center text-sm text-mutado md:col-span-2">Nenhuma notícia por enquanto.</p>}
      </div>
    </div>
  );
}
