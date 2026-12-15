import type { Metadata } from "next";
import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { type ConversaResumo, quandoCurto } from "@/lib/mensagens";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mensagens" };

/** Conversas dos meus grupos e conversas diretas, a mais recente primeiro. */
export default async function Mensagens() {
  const supabase = await criarClienteSupabase();
  const { data } = await supabase
    .from("minhas_conversas")
    .select("id, tipo, titulo, outro_id, foto_url, ultima_texto, ultima_em, nao_lidas")
    .returns<ConversaResumo[]>();

  const conversas = (data ?? []).sort((a, b) => {
    // Grupos sem mensagem ficam no topo da lista de grupos; diretas vazias não aparecem.
    if (a.tipo !== b.tipo && (!a.ultima_em || !b.ultima_em)) return a.tipo === "grupo" ? -1 : 1;
    return (b.ultima_em ?? "").localeCompare(a.ultima_em ?? "");
  });
  const visiveis = conversas.filter((c) => c.tipo === "grupo" || c.ultima_em);

  return (
    <div className="px-6 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Mensagens</h1>
        <Link href="/mensagens/nova" aria-label="Nova conversa" className="flex size-11 items-center justify-center rounded-full bg-roxo text-2xl leading-none font-semibold">
          +
        </Link>
      </div>

      <ul className="mt-4 flex flex-col divide-y divide-borda">
        {visiveis.map((c) => (
          <li key={c.id}>
            <Link href={`/mensagens/${c.id}`} className="flex items-center gap-3 py-3">
              {c.tipo === "grupo" ? (
                <span aria-hidden="true" className="flex size-[46px] shrink-0 items-center justify-center rounded-full bg-roxo text-sm font-semibold">
                  {(c.titulo ?? "G").slice(0, 2).toUpperCase()}
                </span>
              ) : (
                <Avatar nome={c.titulo ?? ""} foto={c.foto_url} tamanho="p" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={`truncate font-corpo text-[16px] ${c.nao_lidas ? "font-semibold" : "font-semibold"}`}>
                    {c.tipo === "grupo" ? `Grupo ${c.titulo}` : c.titulo || "Sem nome"}
                  </p>
                  {c.ultima_em ? <span className="shrink-0 text-xs text-mutado">{quandoCurto(c.ultima_em)}</span> : null}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className={`truncate text-sm ${c.nao_lidas ? "text-texto" : "text-mutado"}`}>{c.ultima_texto ?? "Nenhuma mensagem ainda."}</p>
                  {c.nao_lidas ? (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#F87D73] px-1.5 text-[11px] font-semibold text-[#0F0E0E]">
                      {c.nao_lidas}
                    </span>
                  ) : null}
                </div>
              </div>
            </Link>
          </li>
        ))}
        {visiveis.length ? null : <li className="mt-6 text-center text-sm text-mutado">Nenhuma conversa ainda. Toque em + para começar.</li>}
      </ul>
    </div>
  );
}
