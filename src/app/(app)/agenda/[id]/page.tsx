/* eslint-disable @next/next/no-img-element -- imagem do Storage, já reduzida no envio. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";

import { BotoesPresenca } from "@/components/botoes-presenca";
import { IconeAgenda, IconeLocal, IconeVoltar } from "@/components/icones";
import { CAMPOS_AGENDA, formatarDiaLongo, formatarHora, NOME_CATEGORIA, NOME_TIPO, temConfirmacao, type ItemAgenda } from "@/lib/eventos";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { type Confirmacao, PainelConfirmacoes } from "./confirmacoes";

export const metadata: Metadata = { title: "Evento" };

/** Detalhe do evento: tudo que não cabe no card da lista. Quem pode ver é decidido pela RLS da view agenda. */
export default async function EventoPagina({ params, searchParams }: PageProps<"/agenda/[id]">) {
  const { id } = await params;
  const { aba, cobrados } = await searchParams;
  const supabase = await criarClienteSupabase();
  const { data: e } = await supabase.from("agenda").select(CAMPOS_AGENDA).eq("id", id).maybeSingle<ItemAgenda>();
  if (!e) notFound();
  // Só quem organiza recebe linhas (Admin, quem criou, coordenador do grupo). Para os demais vem vazio.
  const confirmacoes = temConfirmacao(e) ? ((await supabase.rpc("confirmacoes", { evento: e.id })).data as Confirmacao[] | null) : null;

  const etiquetas = [
    NOME_TIPO[e.tipo],
    e.formato,
    e.alcance === "pessoal" ? "Só você" : e.alcance === "publico" ? "Aberto" : null,
    ...(e.categorias ?? []).map((c) => NOME_CATEGORIA[c]),
  ].filter(Boolean);

  return (
    <article className="pb-6">
      {e.imagem_url ? <img src={e.imagem_url} alt="" className="aspect-video w-full object-cover" /> : null}
      <div className="px-7 pt-4">
        <div className="flex items-center justify-between">
          <Link href="/agenda" className="-ml-1 flex h-11 items-center gap-1 text-sm text-mutado">
            <IconeVoltar className="size-5" /> Agenda
          </Link>
          {e.posso_editar ? (
            <Link href={`/agenda/${e.id}/editar`} className="text-sm font-semibold text-roxo-claro underline">
              Editar
            </Link>
          ) : null}
        </div>
        <p className="text-xs text-mutado">{etiquetas.join(" · ")}</p>
        <h1 className="mt-1 text-[22px] leading-tight font-semibold">{e.titulo}</h1>

        <p className="mt-4 flex items-center gap-2 text-[17px]">
          <IconeAgenda className="size-6 shrink-0" />
          <span className="first-letter:uppercase">
            {formatarDiaLongo(e.inicio)}, {formatarHora(e.inicio)}
            {e.fim ? ` até ${formatarHora(e.fim)}` : ""}
          </span>
        </p>
        {e.local ? (
          <p className="mt-2 flex items-center gap-2 text-[17px]">
            <IconeLocal className="size-6 shrink-0" />
            {e.local}
          </p>
        ) : null}
        {e.link_online ? (
          <a
            href={e.link_online}
            target="_blank"
            rel="noreferrer"
            className="mt-4 flex h-11 items-center justify-center rounded-xl bg-roxo text-sm font-semibold"
          >
            Entrar pelo link
          </a>
        ) : null}

        {temConfirmacao(e) ? <BotoesPresenca evento={e.id} atual={e.minha_resposta} /> : null}

        {e.descricao ? (
          <div className="texto-longo mt-6 text-[16px] leading-relaxed whitespace-pre-line text-texto-2">
            <ComLinks texto={e.descricao} />
          </div>
        ) : null}

        {confirmacoes?.length ? (
          <PainelConfirmacoes
            evento={e.id}
            lista={confirmacoes}
            aba={aba === "checkin" ? "checkin" : "confirmacoes"}
            podeCobrar={e.alcance !== "publico"}
            cobrados={typeof cobrados === "string" ? cobrados : undefined}
          />
        ) : null}
      </div>
    </article>
  );
}

/** Deixa clicáveis os endereços https que aparecem na descrição. */
function ComLinks({ texto }: { texto: string }) {
  const partes = texto.split(/(https?:\/\/[^\s]*[^\s.,;:!?)])/g);
  return partes.map((p, i) =>
    /^https?:\/\//.test(p) ? (
      <a key={i} href={p} target="_blank" rel="noreferrer" className="text-roxo-claro underline">
        {p}
      </a>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    ),
  );
}
