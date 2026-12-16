import type { Metadata } from "next";
import Link from "next/link";

import { TextoFormatado } from "@/components/texto-formatado";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sobre o app" };

/** Texto escrito pelo Admin em Gestão > Sobre o app. */
export default async function Pagina() {
  const sessao = await carregarSessao();
  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("textos_app").select("texto").eq("chave", "sobre").maybeSingle();

  return (
    <div className="px-7 py-8">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-xl font-semibold">Sobre o app</h1>
        {sessao?.ehAdmin ? (
          <Link href="/gestao/sobre" className="text-xs font-semibold text-roxo-claro">
            Editar
          </Link>
        ) : null}
      </div>
      <div className="mt-5">
        {data?.texto ? (
          <TextoFormatado texto={data.texto} />
        ) : (
          <p className="text-sm text-mutado">App dos Embaixadores do Programa Conecta AMVE.</p>
        )}
      </div>
    </div>
  );
}
